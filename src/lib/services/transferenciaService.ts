import { prisma } from '@/lib/prisma';
import {
  Localizacao,
  PerfilUsuario,
  Prisma,
  StatusContabil,
  StatusOperacionalBem,
  StatusTransferencia,
  TipoEventoHistorico,
} from '@prisma/client';
import { UserSession } from '@/types/auth';

export class AppError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = 'AppError';
    this.status = status;
  }
}

export interface CriarTransferenciaInput {
  bemId: string;
  localizacaoDestinoId: string;
  justificativa: string;
  enviarImediatamente?: boolean;
}

export interface ExecutarAcaoInput {
  acao:
    | 'ENVIAR_PATRIMONIO'
    | 'VALIDAR_PATRIMONIO'
    | 'APROVAR_ORIGEM'
    | 'APROVAR_DESTINO'
    | 'CONFIRMAR_RETIRADA'
    | 'CONFIRMAR_ENTREGA'
    | 'REPROVAR'
    | 'CANCELAR';
  motivoOuObservacao?: string;
}

export interface FiltrosBensInput {
  q?: string;
  statusContabil?: StatusContabil;
  apenasDisponiveis?: boolean;
  page?: number;
  pageSize?: number;
}

const TRANSF_INCLUDE = {
  bem: {
    include: {
      centroCusto: true,
      localizacao: { include: { parent: true } },
      funcionarioDetentor: true,
    },
  },
  localizacaoOrigem: {
    include: { parent: true },
  },
  localizacaoDestino: {
    include: { parent: true },
  },
  solicitante: {
    select: { id: true, nome: true, email: true, perfil: true, matricula: true },
  },
} satisfies Prisma.TransferenciaInclude;

/**
 * Gera o próximo código de protocolo sequencial anual (Ex: TRF-2026-0001)
 */
export async function gerarCodigoProtocolo(
  tx: Prisma.TransactionClient
): Promise<string> {
  const anoAtual = new Date().getFullYear();
  const prefixo = `TRF-${anoAtual}-`;

  const ultima = await tx.transferencia.findFirst({
    where: {
      codigoProtocolo: {
        startsWith: prefixo,
      },
    },
    orderBy: {
      codigoProtocolo: 'desc',
    },
    select: {
      codigoProtocolo: true,
    },
  });

  let sequencial = 1;
  if (ultima?.codigoProtocolo) {
    const partes = ultima.codigoProtocolo.split('-');
    if (partes.length === 3) {
      const num = parseInt(partes[2], 10);
      if (!isNaN(num)) sequencial = num + 1;
    }
  }

  return `${prefixo}${String(sequencial).padStart(4, '0')}`;
}

/**
 * Validação de Escopo de Movimentação (Regra de Negócio 1):
 * - Pode ser entre unidades diferentes OU na mesma unidade (mudança de sublocalização/sala).
 * - NÃO pode ser exatamente a mesma localização física.
 */
export function validarEscopoMovimentacao(
  localizacaoOrigemId: string,
  localizacaoDestinoId: string
) {
  if (localizacaoOrigemId === localizacaoDestinoId) {
    throw new AppError(
      'Movimentação inválida: a localização de destino não pode ser idêntica à localização de origem.'
    );
  }
}

/**
 * Valida se o usuário pertence à unidade (nível 1) da localização da transferência.
 */
function validarPertencimentoUnidade(
  usuarioLoc: Pick<Localizacao, 'codigo' | 'nome' | 'unidadeCodigo'>,
  transferenciaLoc: Pick<Localizacao, 'codigo' | 'nome' | 'unidadeCodigo'>,
  papel: 'origem' | 'destino'
) {
  if (usuarioLoc.unidadeCodigo !== transferenciaLoc.unidadeCodigo) {
    throw new AppError(
      `Acesso negado: o usuário pertence à unidade ${usuarioLoc.unidadeCodigo} (${usuarioLoc.nome}) e não pode aprovar pela unidade de ${papel} ${transferenciaLoc.unidadeCodigo} (${transferenciaLoc.nome}).`,
      403
    );
  }
}

async function buscarUsuarioComLocalizacao(
  tx: Prisma.TransactionClient,
  usuarioId: string
) {
  const usuarioDb = await tx.usuario.findUnique({
    where: { id: usuarioId },
    include: { localizacao: true },
  });
  if (!usuarioDb || !usuarioDb.ativo) {
    throw new AppError('Usuário autenticado não encontrado ou inativo.', 403);
  }
  return usuarioDb;
}

/**
 * Criação de Transferência (Rascunho ou Envio Direto ao Patrimônio)
 */
export async function criarTransferencia(
  input: CriarTransferenciaInput,
  usuario: UserSession
) {
  if (!input.bemId) throw new AppError('O bem patrimonial deve ser informado.');
  if (!input.localizacaoDestinoId)
    throw new AppError('A localização de destino é obrigatória.');
  if (!input.justificativa?.trim())
    throw new AppError('A justificativa da transferência é obrigatória.');

  return await prisma.$transaction(async (tx) => {
    const bem = await tx.bemPatrimonial.findUnique({
      where: { id: input.bemId },
      include: { localizacao: true },
    });

    if (!bem) {
      throw new AppError('Bem patrimonial não encontrado.', 404);
    }

    if (bem.statusContabil === StatusContabil.BAIXADO) {
      throw new AppError(
        `Movimentação bloqueada: o bem (Reduzido ${bem.reduzido}${bem.plaqueta ? ` / Plaqueta ${bem.plaqueta}` : ''}) possui status contábil BAIXADO e não pode ser transferido.`
      );
    }

    if (bem.statusOperacional !== StatusOperacionalBem.DISPONIVEL) {
      throw new AppError(
        `O bem (Reduzido ${bem.reduzido}) não está disponível para transferência (Status atual: ${bem.statusOperacional}).`
      );
    }

    if (!bem.localizacaoId || !bem.localizacao) {
      throw new AppError(
        'O bem não possui localização física cadastrada para servir como origem da transferência.'
      );
    }

    const transferenciaAtiva = await tx.transferencia.findFirst({
      where: {
        bemId: bem.id,
        status: {
          notIn: [
            StatusTransferencia.CONCLUIDA,
            StatusTransferencia.REPROVADA,
            StatusTransferencia.CANCELADA,
          ],
        },
      },
      select: { codigoProtocolo: true, status: true },
    });

    if (transferenciaAtiva) {
      throw new AppError(
        `O bem já possui uma movimentação em andamento (Protocolo: ${transferenciaAtiva.codigoProtocolo}, Status: ${transferenciaAtiva.status}).`
      );
    }

    const destino = await tx.localizacao.findUnique({
      where: { id: input.localizacaoDestinoId },
    });

    if (!destino || !destino.ativo) {
      throw new AppError('Localização de destino não encontrada ou inativa.', 404);
    }

    validarEscopoMovimentacao(bem.localizacaoId, destino.id);

    const codigoProtocolo = await gerarCodigoProtocolo(tx);
    const statusInicial = input.enviarImediatamente
      ? StatusTransferencia.AGUARDANDO_PATRIMONIO
      : StatusTransferencia.RASCUNHO;

    const novaTransferencia = await tx.transferencia.create({
      data: {
        codigoProtocolo,
        bemId: bem.id,
        solicitanteId: usuario.id,
        localizacaoOrigemId: bem.localizacaoId,
        localizacaoDestinoId: destino.id,
        justificativa: input.justificativa.trim(),
        status: statusInicial,
      },
    });

    if (input.enviarImediatamente) {
      await tx.bemPatrimonial.update({
        where: { id: bem.id },
        data: { statusOperacional: StatusOperacionalBem.EM_TRANSFERENCIA },
      });
    }

    await tx.historicoTransferencia.create({
      data: {
        transferenciaId: novaTransferencia.id,
        usuarioId: usuario.id,
        perfilAtor: usuario.perfil as PerfilUsuario,
        tipoEvento: TipoEventoHistorico.CRIADA,
        statusAnterior: null,
        statusNovo: statusInicial,
        observacao: input.enviarImediatamente
          ? 'Transferência criada e submetida diretamente para validação do Patrimônio (DFAS).'
          : 'Rascunho de transferência criado.',
      },
    });

    if (input.enviarImediatamente) {
      await tx.historicoTransferencia.create({
        data: {
          transferenciaId: novaTransferencia.id,
          usuarioId: usuario.id,
          perfilAtor: usuario.perfil as PerfilUsuario,
          tipoEvento: TipoEventoHistorico.ENVIADA_PATRIMONIO,
          statusAnterior: StatusTransferencia.RASCUNHO,
          statusNovo: StatusTransferencia.AGUARDANDO_PATRIMONIO,
          observacao: 'Encaminhado para a fila de validação patrimonial (DFAS).',
        },
      });
    }

    return novaTransferencia;
  });
}

/**
 * Enviar Rascunho para Análise do Patrimônio (DFAS)
 */
export async function enviarParaPatrimonio(
  transferenciaId: string,
  usuario: UserSession
) {
  return await prisma.$transaction(async (tx) => {
    const trf = await tx.transferencia.findUnique({
      where: { id: transferenciaId },
      include: { bem: true },
    });

    if (!trf) throw new AppError('Transferência não encontrada.', 404);
    if (trf.status !== StatusTransferencia.RASCUNHO) {
      throw new AppError('Apenas transferências em RASCUNHO podem ser enviadas.');
    }
    if (
      trf.solicitanteId !== usuario.id &&
      usuario.perfil !== PerfilUsuario.PATRIMONIO
    ) {
      throw new AppError('Apenas o solicitante responsável pode enviar o rascunho.', 403);
    }
    if (trf.bem.statusContabil === StatusContabil.BAIXADO) {
      throw new AppError('Bens com status contábil BAIXADO não podem ser transferidos.');
    }

    await tx.bemPatrimonial.update({
      where: { id: trf.bemId },
      data: { statusOperacional: StatusOperacionalBem.EM_TRANSFERENCIA },
    });

    const atualizada = await tx.transferencia.update({
      where: { id: trf.id },
      data: { status: StatusTransferencia.AGUARDANDO_PATRIMONIO },
    });

    await tx.historicoTransferencia.create({
      data: {
        transferenciaId: trf.id,
        usuarioId: usuario.id,
        perfilAtor: usuario.perfil as PerfilUsuario,
        tipoEvento: TipoEventoHistorico.ENVIADA_PATRIMONIO,
        statusAnterior: StatusTransferencia.RASCUNHO,
        statusNovo: StatusTransferencia.AGUARDANDO_PATRIMONIO,
        observacao: 'Rascunho finalizado e submetido para validação do Patrimônio (DFAS).',
      },
    });

    return atualizada;
  });
}

/**
 * Validação do Patrimônio (DFAS - 100% Obrigatória)
 * AGUARDANDO_PATRIMONIO -> AGUARDANDO_ORIGEM
 */
export async function validarPatrimonio(
  transferenciaId: string,
  usuario: UserSession,
  observacao?: string
) {
  if (usuario.perfil !== PerfilUsuario.PATRIMONIO) {
    throw new AppError(
      'Apenas membros do Patrimônio (DFAS) podem validar transferências.',
      403
    );
  }

  return await prisma.$transaction(async (tx) => {
    const trf = await tx.transferencia.findUnique({
      where: { id: transferenciaId },
      include: { bem: true },
    });

    if (!trf) throw new AppError('Transferência não encontrada.', 404);
    if (trf.status !== StatusTransferencia.AGUARDANDO_PATRIMONIO) {
      throw new AppError('A transferência não está no status AGUARDANDO_PATRIMONIO.');
    }
    if (trf.bem.statusContabil === StatusContabil.BAIXADO) {
      throw new AppError('Bens BAIXADOS não podem prosseguir em transferência.');
    }

    const agora = new Date();
    const atualizada = await tx.transferencia.update({
      where: { id: trf.id },
      data: {
        status: StatusTransferencia.AGUARDANDO_ORIGEM,
        validadoPatrimonioEm: agora,
        validadoPatrimonioPorId: usuario.id,
      },
    });

    await tx.historicoTransferencia.create({
      data: {
        transferenciaId: trf.id,
        usuarioId: usuario.id,
        perfilAtor: usuario.perfil as PerfilUsuario,
        tipoEvento: TipoEventoHistorico.VALIDADA_PATRIMONIO,
        statusAnterior: StatusTransferencia.AGUARDANDO_PATRIMONIO,
        statusNovo: StatusTransferencia.AGUARDANDO_ORIGEM,
        observacao:
          observacao?.trim() ||
          'Validação patrimonial efetuada com sucesso pelo DFAS.',
      },
    });

    return atualizada;
  });
}

/**
 * Aprovação da Unidade de Origem (Obrigatória + Validação de Unidade)
 * AGUARDANDO_ORIGEM -> AGUARDANDO_DESTINO
 */
export async function aprovarOrigem(
  transferenciaId: string,
  usuario: UserSession,
  observacao?: string
) {
  if (usuario.perfil !== PerfilUsuario.ORIGEM) {
    throw new AppError(
      'Apenas o Gestor da Unidade de Origem (perfil ORIGEM) pode autorizar a liberação do bem.',
      403
    );
  }

  return await prisma.$transaction(async (tx) => {
    const usuarioDb = await buscarUsuarioComLocalizacao(tx, usuario.id);
    if (usuarioDb.perfil !== PerfilUsuario.ORIGEM) {
      throw new AppError('Perfil do usuário não autorizado para aprovação de origem.', 403);
    }

    const trf = await tx.transferencia.findUnique({
      where: { id: transferenciaId },
      include: { localizacaoOrigem: true },
    });

    if (!trf) throw new AppError('Transferência não encontrada.', 404);
    if (trf.status !== StatusTransferencia.AGUARDANDO_ORIGEM) {
      throw new AppError('A transferência não está aguardando aprovação da origem.');
    }

    validarPertencimentoUnidade(usuarioDb.localizacao, trf.localizacaoOrigem, 'origem');

    const agora = new Date();
    const atualizada = await tx.transferencia.update({
      where: { id: trf.id },
      data: {
        status: StatusTransferencia.AGUARDANDO_DESTINO,
        aprovadoOrigemEm: agora,
        aprovadoOrigemPorId: usuario.id,
      },
    });

    await tx.historicoTransferencia.create({
      data: {
        transferenciaId: trf.id,
        usuarioId: usuario.id,
        perfilAtor: usuario.perfil as PerfilUsuario,
        tipoEvento: TipoEventoHistorico.APROVADA_ORIGEM,
        statusAnterior: StatusTransferencia.AGUARDANDO_ORIGEM,
        statusNovo: StatusTransferencia.AGUARDANDO_DESTINO,
        observacao:
          observacao?.trim() ||
          `Liberação do bem aprovada pela unidade de origem (${trf.localizacaoOrigem.codigo}).`,
      },
    });

    return atualizada;
  });
}

/**
 * Aprovação da Unidade de Destino (Obrigatória + Validação de Unidade)
 * AGUARDANDO_DESTINO -> AGUARDANDO_LOGISTICA
 */
export async function aprovarDestino(
  transferenciaId: string,
  usuario: UserSession,
  observacao?: string
) {
  if (usuario.perfil !== PerfilUsuario.DESTINO) {
    throw new AppError(
      'Apenas o Gestor da Unidade de Destino (perfil DESTINO) pode aceitar o recebimento do bem.',
      403
    );
  }

  return await prisma.$transaction(async (tx) => {
    const usuarioDb = await buscarUsuarioComLocalizacao(tx, usuario.id);
    if (usuarioDb.perfil !== PerfilUsuario.DESTINO) {
      throw new AppError('Perfil do usuário não autorizado para aprovação de destino.', 403);
    }

    const trf = await tx.transferencia.findUnique({
      where: { id: transferenciaId },
      include: { localizacaoDestino: true },
    });

    if (!trf) throw new AppError('Transferência não encontrada.', 404);
    if (trf.status !== StatusTransferencia.AGUARDANDO_DESTINO) {
      throw new AppError('A transferência não está aguardando aprovação do destino.');
    }

    validarPertencimentoUnidade(usuarioDb.localizacao, trf.localizacaoDestino, 'destino');

    const agora = new Date();
    const atualizada = await tx.transferencia.update({
      where: { id: trf.id },
      data: {
        status: StatusTransferencia.AGUARDANDO_LOGISTICA,
        aprovadoDestinoEm: agora,
        aprovadoDestinoPorId: usuario.id,
      },
    });

    await tx.historicoTransferencia.create({
      data: {
        transferenciaId: trf.id,
        usuarioId: usuario.id,
        perfilAtor: usuario.perfil as PerfilUsuario,
        tipoEvento: TipoEventoHistorico.APROVADA_DESTINO,
        statusAnterior: StatusTransferencia.AGUARDANDO_DESTINO,
        statusNovo: StatusTransferencia.AGUARDANDO_LOGISTICA,
        observacao:
          observacao?.trim() ||
          `Recebimento do bem aceito pela unidade de destino (${trf.localizacaoDestino.codigo}).`,
      },
    });

    return atualizada;
  });
}

/**
 * Confirmação de Retirada pela Logística (DFAL)
 * AGUARDANDO_LOGISTICA -> EM_TRANSITO
 */
export async function confirmarRetirada(
  transferenciaId: string,
  usuario: UserSession,
  observacao?: string
) {
  if (usuario.perfil !== PerfilUsuario.LOGISTICA) {
    throw new AppError(
      'Apenas o Apoio Logístico (DFAL / perfil LOGISTICA) pode confirmar a retirada física do bem.',
      403
    );
  }

  return await prisma.$transaction(async (tx) => {
    const trf = await tx.transferencia.findUnique({
      where: { id: transferenciaId },
    });

    if (!trf) throw new AppError('Transferência não encontrada.', 404);
    if (trf.status !== StatusTransferencia.AGUARDANDO_LOGISTICA) {
      throw new AppError('A transferência não está pronta para retirada logística.');
    }

    const agora = new Date();
    const atualizada = await tx.transferencia.update({
      where: { id: trf.id },
      data: {
        status: StatusTransferencia.EM_TRANSITO,
        retiradaEm: agora,
        retiradaPorId: usuario.id,
      },
    });

    await tx.historicoTransferencia.create({
      data: {
        transferenciaId: trf.id,
        usuarioId: usuario.id,
        perfilAtor: usuario.perfil as PerfilUsuario,
        tipoEvento: TipoEventoHistorico.RETIRADA_CONFIRMADA,
        statusAnterior: StatusTransferencia.AGUARDANDO_LOGISTICA,
        statusNovo: StatusTransferencia.EM_TRANSITO,
        observacao:
          observacao?.trim() ||
          'Bem retirado fisicamente na origem pela equipe de Logística (DFAL).',
      },
    });

    return atualizada;
  });
}

/**
 * Confirmação de Entrega pela Logística (DFAL)
 * EM_TRANSITO -> CONCLUIDA
 * Atualiza atomicamente a localizacaoId e statusOperacional do BemPatrimonial.
 */
export async function confirmarEntrega(
  transferenciaId: string,
  usuario: UserSession,
  observacao?: string
) {
  if (usuario.perfil !== PerfilUsuario.LOGISTICA) {
    throw new AppError(
      'Apenas o Apoio Logístico (DFAL / perfil LOGISTICA) pode confirmar a entrega física do bem no destino.',
      403
    );
  }

  return await prisma.$transaction(async (tx) => {
    const trf = await tx.transferencia.findUnique({
      where: { id: transferenciaId },
      include: { bem: true, localizacaoDestino: true },
    });

    if (!trf) throw new AppError('Transferência não encontrada.', 404);
    if (trf.status !== StatusTransferencia.EM_TRANSITO) {
      throw new AppError('A transferência não está com status EM_TRANSITO.');
    }

    const agora = new Date();

    await tx.bemPatrimonial.update({
      where: { id: trf.bemId },
      data: {
        localizacaoId: trf.localizacaoDestinoId,
        statusOperacional: StatusOperacionalBem.DISPONIVEL,
      },
    });

    const atualizada = await tx.transferencia.update({
      where: { id: trf.id },
      data: {
        status: StatusTransferencia.CONCLUIDA,
        entregaEm: agora,
        entregaPorId: usuario.id,
      },
    });

    await tx.historicoTransferencia.create({
      data: {
        transferenciaId: trf.id,
        usuarioId: usuario.id,
        perfilAtor: usuario.perfil as PerfilUsuario,
        tipoEvento: TipoEventoHistorico.ENTREGA_CONFIRMADA,
        statusAnterior: StatusTransferencia.EM_TRANSITO,
        statusNovo: StatusTransferencia.CONCLUIDA,
        observacao:
          observacao?.trim() ||
          `Bem entregue com sucesso no destino (${trf.localizacaoDestino.codigo} - ${trf.localizacaoDestino.nome}). Localização patrimonial atualizada.`,
      },
    });

    return atualizada;
  });
}

/**
 * Reprovação de Transferência (Exige motivo obrigatório e validação de perfil/unidade)
 */
export async function reprovarTransferencia(
  transferenciaId: string,
  usuario: UserSession,
  motivo: string
) {
  if (!motivo || motivo.trim().length < 5) {
    throw new AppError(
      'O motivo da reprovação é obrigatório e deve conter pelo menos 5 caracteres.'
    );
  }

  return await prisma.$transaction(async (tx) => {
    const usuarioDb = await buscarUsuarioComLocalizacao(tx, usuario.id);
    const trf = await tx.transferencia.findUnique({
      where: { id: transferenciaId },
      include: { localizacaoOrigem: true, localizacaoDestino: true },
    });

    if (!trf) throw new AppError('Transferência não encontrada.', 404);

    if (trf.status === StatusTransferencia.AGUARDANDO_PATRIMONIO) {
      if (usuarioDb.perfil !== PerfilUsuario.PATRIMONIO) {
        throw new AppError('Apenas o Patrimônio (DFAS) pode reprovar nesta etapa.', 403);
      }
    } else if (trf.status === StatusTransferencia.AGUARDANDO_ORIGEM) {
      if (usuarioDb.perfil !== PerfilUsuario.ORIGEM) {
        throw new AppError('Apenas o gestor de ORIGEM pode recusar nesta etapa.', 403);
      }
      validarPertencimentoUnidade(usuarioDb.localizacao, trf.localizacaoOrigem, 'origem');
    } else if (trf.status === StatusTransferencia.AGUARDANDO_DESTINO) {
      if (usuarioDb.perfil !== PerfilUsuario.DESTINO) {
        throw new AppError('Apenas o gestor de DESTINO pode recusar nesta etapa.', 403);
      }
      validarPertencimentoUnidade(usuarioDb.localizacao, trf.localizacaoDestino, 'destino');
    } else {
      throw new AppError(
        `A transferência no status atual (${trf.status}) não pode ser reprovada.`
      );
    }

    await tx.bemPatrimonial.update({
      where: { id: trf.bemId },
      data: { statusOperacional: StatusOperacionalBem.DISPONIVEL },
    });

    const atualizada = await tx.transferencia.update({
      where: { id: trf.id },
      data: {
        status: StatusTransferencia.REPROVADA,
        motivoEncerramento: motivo.trim(),
      },
    });

    await tx.historicoTransferencia.create({
      data: {
        transferenciaId: trf.id,
        usuarioId: usuario.id,
        perfilAtor: usuario.perfil as PerfilUsuario,
        tipoEvento: TipoEventoHistorico.REPROVADA,
        statusAnterior: trf.status,
        statusNovo: StatusTransferencia.REPROVADA,
        observacao: `Transferência reprovada. Motivo: ${motivo.trim()}`,
      },
    });

    return atualizada;
  });
}

/**
 * Cancelamento de Transferência (Exige motivo obrigatório)
 */
export async function cancelarTransferencia(
  transferenciaId: string,
  usuario: UserSession,
  motivo: string
) {
  if (!motivo || motivo.trim().length < 5) {
    throw new AppError(
      'O motivo do cancelamento é obrigatório e deve conter pelo menos 5 caracteres.'
    );
  }

  return await prisma.$transaction(async (tx) => {
    const trf = await tx.transferencia.findUnique({
      where: { id: transferenciaId },
    });

    if (!trf) throw new AppError('Transferência não encontrada.', 404);

    const statusBloqueados: StatusTransferencia[] = [
      StatusTransferencia.EM_TRANSITO,
      StatusTransferencia.CONCLUIDA,
      StatusTransferencia.REPROVADA,
      StatusTransferencia.CANCELADA,
    ];

    if (statusBloqueados.includes(trf.status)) {
      throw new AppError(`Transferências no status ${trf.status} não podem ser canceladas.`);
    }

    if (
      trf.solicitanteId !== usuario.id &&
      usuario.perfil !== PerfilUsuario.PATRIMONIO
    ) {
      throw new AppError(
        'Apenas o solicitante da transferência ou o Patrimônio (DFAS) podem cancelá-la.',
        403
      );
    }

    await tx.bemPatrimonial.update({
      where: { id: trf.bemId },
      data: { statusOperacional: StatusOperacionalBem.DISPONIVEL },
    });

    const atualizada = await tx.transferencia.update({
      where: { id: trf.id },
      data: {
        status: StatusTransferencia.CANCELADA,
        motivoEncerramento: motivo.trim(),
      },
    });

    await tx.historicoTransferencia.create({
      data: {
        transferenciaId: trf.id,
        usuarioId: usuario.id,
        perfilAtor: usuario.perfil as PerfilUsuario,
        tipoEvento: TipoEventoHistorico.CANCELADA,
        statusAnterior: trf.status,
        statusNovo: StatusTransferencia.CANCELADA,
        observacao: `Transferência cancelada. Motivo: ${motivo.trim()}`,
      },
    });

    return atualizada;
  });
}

/**
 * Buscar Transferência Completa com Bem, Localizações, Atores e Histórico Cronológico
 */
export async function buscarTransferenciaPorId(id: string) {
  return await prisma.transferencia.findUnique({
    where: { id },
    include: {
      ...TRANSF_INCLUDE,
      validadoPatrimonioPor: {
        select: { id: true, nome: true, email: true, matricula: true },
      },
      aprovadoOrigemPor: {
        select: { id: true, nome: true, email: true, matricula: true },
      },
      aprovadoDestinoPor: {
        select: { id: true, nome: true, email: true, matricula: true },
      },
      retiradaPor: {
        select: { id: true, nome: true, email: true, matricula: true },
      },
      entregaPor: {
        select: { id: true, nome: true, email: true, matricula: true },
      },
      historicos: {
        include: {
          usuario: {
            select: { id: true, nome: true, email: true, matricula: true },
          },
        },
        orderBy: { ocorridoEm: 'asc' },
      },
    },
  });
}

/**
 * Listagem de Transferências com filtros opcionais
 */
export async function listarTransferencias(filtros?: {
  status?: StatusTransferencia;
  unidadeCodigo?: string;
  solicitanteId?: string;
  termoBusca?: string;
}) {
  const where: Prisma.TransferenciaWhereInput = {};

  if (filtros?.status) {
    where.status = filtros.status;
  }

  if (filtros?.solicitanteId) {
    where.solicitanteId = filtros.solicitanteId;
  }

  if (filtros?.unidadeCodigo) {
    where.OR = [
      { localizacaoOrigem: { unidadeCodigo: filtros.unidadeCodigo } },
      { localizacaoDestino: { unidadeCodigo: filtros.unidadeCodigo } },
    ];
  }

  if (filtros?.termoBusca?.trim()) {
    const termo = filtros.termoBusca.trim();
    where.AND = [
      {
        OR: [
          { codigoProtocolo: { contains: termo, mode: 'insensitive' } },
          {
            bem: {
              OR: [
                { plaqueta: { contains: termo, mode: 'insensitive' } },
                { reduzido: { contains: termo, mode: 'insensitive' } },
                { nome: { contains: termo, mode: 'insensitive' } },
              ],
            },
          },
          { localizacaoOrigem: { codigo: { contains: termo, mode: 'insensitive' } } },
          { localizacaoOrigem: { nome: { contains: termo, mode: 'insensitive' } } },
          { localizacaoDestino: { codigo: { contains: termo, mode: 'insensitive' } } },
          { localizacaoDestino: { nome: { contains: termo, mode: 'insensitive' } } },
        ],
      },
    ];
  }

  return await prisma.transferencia.findMany({
    where,
    include: TRANSF_INCLUDE,
    orderBy: { criadoEm: 'desc' },
    take: 100,
  });
}

/**
 * Fila de Pendências Filtrada pelo Perfil e Unidade do Usuário Logado
 */
export async function listarPendenciasDoUsuario(usuario: UserSession) {
  let where: Prisma.TransferenciaWhereInput = {};

  switch (usuario.perfil) {
    case PerfilUsuario.SOLICITANTE:
      where = {
        solicitanteId: usuario.id,
        status: StatusTransferencia.RASCUNHO,
      };
      break;

    case PerfilUsuario.PATRIMONIO:
      where = {
        status: StatusTransferencia.AGUARDANDO_PATRIMONIO,
      };
      break;

    case PerfilUsuario.ORIGEM:
      where = {
        status: StatusTransferencia.AGUARDANDO_ORIGEM,
        localizacaoOrigem: {
          unidadeCodigo: usuario.unidadeCodigo,
        },
      };
      break;

    case PerfilUsuario.DESTINO:
      where = {
        status: StatusTransferencia.AGUARDANDO_DESTINO,
        localizacaoDestino: {
          unidadeCodigo: usuario.unidadeCodigo,
        },
      };
      break;

    case PerfilUsuario.LOGISTICA:
      where = {
        status: {
          in: [
            StatusTransferencia.AGUARDANDO_LOGISTICA,
            StatusTransferencia.EM_TRANSITO,
          ],
        },
      };
      break;
  }

  return await prisma.transferencia.findMany({
    where,
    include: TRANSF_INCLUDE,
    orderBy: { criadoEm: 'asc' },
  });
}

/**
 * Listagem paginada no servidor de Bens Patrimoniais
 * Busca por plaqueta, reduzido, nome, localização e centro de custo.
 */
export async function listarBensPaginados(input: FiltrosBensInput = {}) {
  const page = Math.max(1, Number(input.page) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(input.pageSize) || 25));
  const q = input.q?.trim() || '';

  const where: Prisma.BemPatrimonialWhereInput = {};

  if (input.apenasDisponiveis) {
    where.statusOperacional = StatusOperacionalBem.DISPONIVEL;
    where.statusContabil = { not: StatusContabil.BAIXADO };
    where.localizacaoId = { not: null };
  } else if (input.statusContabil) {
    where.statusContabil = input.statusContabil;
  }

  if (q) {
    where.OR = [
      { plaqueta: { contains: q, mode: 'insensitive' } },
      { reduzido: { contains: q, mode: 'insensitive' } },
      { nome: { contains: q, mode: 'insensitive' } },
      {
        localizacao: {
          OR: [
            { codigo: { contains: q, mode: 'insensitive' } },
            { nome: { contains: q, mode: 'insensitive' } },
          ],
        },
      },
      {
        centroCusto: {
          OR: [
            { codigo: { contains: q, mode: 'insensitive' } },
            { sigla: { contains: q, mode: 'insensitive' } },
            { nome: { contains: q, mode: 'insensitive' } },
          ],
        },
      },
    ];
  }

  const [total, items] = await Promise.all([
    prisma.bemPatrimonial.count({ where }),
    prisma.bemPatrimonial.findMany({
      where,
      include: {
        centroCusto: true,
        localizacao: { include: { parent: true } },
        funcionarioDetentor: true,
        transferencias: {
          where: {
            status: {
              notIn: [
                StatusTransferencia.CONCLUIDA,
                StatusTransferencia.REPROVADA,
                StatusTransferencia.CANCELADA,
              ],
            },
          },
          select: {
            id: true,
            codigoProtocolo: true,
            status: true,
          },
          take: 1,
        },
      },
      orderBy: [{ plaqueta: 'asc' }, { reduzido: 'asc' }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

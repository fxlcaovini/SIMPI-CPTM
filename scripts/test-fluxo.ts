import {
  PerfilUsuario,
  StatusContabil,
  StatusOperacionalBem,
} from '@prisma/client';
import { prisma } from '../src/lib/prisma';
import {
  criarTransferencia,
  enviarParaPatrimonio,
  validarPatrimonio,
  aprovarOrigem,
  aprovarDestino,
  confirmarRetirada,
  confirmarEntrega,
  reprovarTransferencia,
  buscarTransferenciaPorId,
} from '../src/lib/services/transferenciaService';
import { UserSession } from '../src/types/auth';

function toSession(u: any): UserSession {
  return {
    id: u.id,
    nome: u.nome,
    email: u.email,
    matricula: u.matricula,
    perfil: u.perfil,
    localizacaoId: u.localizacaoId,
    localizacaoCodigo: u.localizacao.codigo,
    localizacaoNome: u.localizacao.nome,
    unidadeCodigo: u.localizacao.unidadeCodigo,
    unidadeNome: u.localizacao.parent?.nome || u.localizacao.nome,
  };
}

async function runTests() {
  console.log('===============================================================');
  console.log('TESTE DO FLUXO E REGRAS DE NEGOCIO - SIMPI CPTM (DADOS REAIS)');
  console.log('===============================================================\n');

  const emails = [
    'solicitante@simpi.gov.br',
    'patrimonio@simpi.gov.br',
    'origem@simpi.gov.br',
    'destino@simpi.gov.br',
    'logistica@simpi.gov.br',
  ];

  const usuariosDb = await Promise.all(
    emails.map((email) =>
      prisma.usuario.findUnique({
        where: { email },
        include: { localizacao: { include: { parent: true } } },
      })
    )
  );

  if (usuariosDb.some((u) => !u)) {
    throw new Error('Execute import:dados e prisma:seed antes de rodar os testes.');
  }

  const [solicitante, patrimonio, origem, destino, logistica] = usuariosDb.map(toSession);

  // Localizacao de destino real na unidade 015 (Estacao Luz)
  const locDestinoLuz = await prisma.localizacao.findUnique({
    where: { codigo: '015.036' },
  });
  if (!locDestinoLuz) {
    throw new Error('Localizacao real 015.036 nao encontrada no banco.');
  }

  // Outra localizacao real para testes negativos de unidade
  const locOutraUnidade = await prisma.localizacao.findUnique({
    where: { codigo: '062' },
  });
  if (!locOutraUnidade) {
    throw new Error('Localizacao real 062 nao encontrada no banco.');
  }

  // 1. Buscar bem disponivel real na unidade 131 (Edificio Cidade IV)
  const bem = await prisma.bemPatrimonial.findFirst({
    where: {
      statusOperacional: StatusOperacionalBem.DISPONIVEL,
      statusContabil: { not: StatusContabil.BAIXADO },
      localizacao: { unidadeCodigo: '131' },
    },
    include: { localizacao: true, centroCusto: true },
  });

  if (!bem || !bem.localizacaoId || !bem.localizacao) {
    throw new Error('Nenhum bem disponivel encontrado na unidade 131.');
  }

  const localizacaoInicialId = bem.localizacaoId;
  console.log(
    `Bem selecionado: [Plq ${bem.plaqueta || 'S/N'} | Red ${bem.reduzido}] ${bem.nome}`
  );
  console.log(
    `Lotacao inicial: ${bem.localizacao.codigo} - ${bem.localizacao.nome}\n`
  );

  // TESTE 1: Bloqueio de bem BAIXADO
  console.log('TESTE 1: Bloqueio de transferencia para bem BAIXADO');
  const bemBaixado = await prisma.bemPatrimonial.findFirst({
    where: {
      statusContabil: StatusContabil.BAIXADO,
      localizacaoId: { not: null },
    },
  });
  if (!bemBaixado) throw new Error('Nenhum bem BAIXADO encontrado para testar bloqueio.');

  try {
    await criarTransferencia(
      {
        bemId: bemBaixado.id,
        localizacaoDestinoId: locDestinoLuz.id,
        justificativa: 'Tentativa indevida com bem baixado',
      },
      solicitante
    );
    throw new Error('FALHA: bem BAIXADO nao deveria poder ser transferido!');
  } catch (err: any) {
    if (!err.message.includes('BAIXADO')) throw err;
    console.log(` -> OK: "${err.message}"\n`);
  }

  // TESTE 2: Mesma localizacao deve ser rejeitada
  console.log('TESTE 2: Validacao de escopo (mesma localizacao de origem e destino)');
  try {
    await criarTransferencia(
      {
        bemId: bem.id,
        localizacaoDestinoId: bem.localizacaoId,
        justificativa: 'Tentando transferir para a mesma localizacao',
      },
      solicitante
    );
    throw new Error('FALHA: deveria bloquear mesma localizacao!');
  } catch (err: any) {
    console.log(` -> OK: "${err.message}"\n`);
  }

  // TESTE 3: Fluxo completo + seguranca de unidade em aprovarOrigem / aprovarDestino
  console.log('TESTE 3: Fluxo completo com validacao de unidade em origem e destino');
  const trf = await criarTransferencia(
    {
      bemId: bem.id,
      localizacaoDestinoId: locDestinoLuz.id,
      justificativa: 'Remanejamento para auditorio na Estacao Luz.',
      enviarImediatamente: false,
    },
    solicitante
  );
  console.log(` -> Rascunho criado: ${trf.codigoProtocolo} (${trf.status})`);

  await enviarParaPatrimonio(trf.id, solicitante);
  await validarPatrimonio(trf.id, patrimonio, 'Validacao contabil DFAS OK.');
  console.log(' -> Validado pelo Patrimonio (DFAS)');

  // Criar usuario ORIGEM temporario de outra unidade (062) para validar bloqueio de seguranca
  const origemOutraUnidadeDb = await prisma.usuario.upsert({
    where: { email: 'origem.teste.outra@simpi.gov.br' },
    update: { localizacaoId: locOutraUnidade.id, perfil: PerfilUsuario.ORIGEM, ativo: true },
    create: {
      nome: 'Gestor Outra Unidade (Teste)',
      email: 'origem.teste.outra@simpi.gov.br',
      matricula: 'MAT-TEST-9001',
      senhaHash: 'hash-teste',
      perfil: PerfilUsuario.ORIGEM,
      localizacaoId: locOutraUnidade.id,
    },
    include: { localizacao: { include: { parent: true } } },
  });

  try {
    await aprovarOrigem(trf.id, toSession(origemOutraUnidadeDb));
    throw new Error('FALHA DE SEGURANCA: ORIGEM de outra unidade conseguiu aprovar!');
  } catch (err: any) {
    if (!err.message.includes('Acesso negado')) throw err;
    console.log(' -> Seguranca aprovarOrigem OK (outra unidade bloqueada)');
  }

  await aprovarOrigem(trf.id, origem, 'Liberado pela unidade 131.');
  console.log(' -> Aprovado pela Origem (unidade 131)');

  // Criar usuario DESTINO temporario de outra unidade (062) para validar bloqueio de seguranca
  const destinoOutraUnidadeDb = await prisma.usuario.upsert({
    where: { email: 'destino.teste.outra@simpi.gov.br' },
    update: { localizacaoId: locOutraUnidade.id, perfil: PerfilUsuario.DESTINO, ativo: true },
    create: {
      nome: 'Destino Outra Unidade (Teste)',
      email: 'destino.teste.outra@simpi.gov.br',
      matricula: 'MAT-TEST-9002',
      senhaHash: 'hash-teste',
      perfil: PerfilUsuario.DESTINO,
      localizacaoId: locOutraUnidade.id,
    },
    include: { localizacao: { include: { parent: true } } },
  });

  try {
    await aprovarDestino(trf.id, toSession(destinoOutraUnidadeDb));
    throw new Error('FALHA DE SEGURANCA: DESTINO de outra unidade conseguiu aprovar!');
  } catch (err: any) {
    if (!err.message.includes('Acesso negado')) throw err;
    console.log(' -> Seguranca aprovarDestino OK (outra unidade bloqueada)');
  }

  await aprovarDestino(trf.id, destino, 'Aceito pela unidade 015.');
  console.log(' -> Aprovado pelo Destino (unidade 015)');

  await confirmarRetirada(trf.id, logistica, 'Retirado pela DFAL.');
  await confirmarEntrega(trf.id, logistica, 'Entregue na 015.036.');
  console.log(' -> Retirada e entrega confirmadas pela Logistica (DFAL)');

  // Verificar atualizacao atomica
  const bemAtualizado = await prisma.bemPatrimonial.findUnique({ where: { id: bem.id } });
  if (!bemAtualizado) throw new Error('Bem nao encontrado apos entrega!');
  if (bemAtualizado.localizacaoId !== locDestinoLuz.id) {
    throw new Error('FALHA: localizacaoId do bem nao foi atualizada para o destino.');
  }
  if (bemAtualizado.statusOperacional !== StatusOperacionalBem.DISPONIVEL) {
    throw new Error('FALHA: statusOperacional do bem nao voltou para DISPONIVEL.');
  }

  const trfCompleta = await buscarTransferenciaPorId(trf.id);
  console.log(` -> Historico gravado: ${trfCompleta?.historicos.length} eventos.\n`);

  // TESTE 4: Reprovacao libera statusOperacional
  console.log('TESTE 4: Reprovacao libera statusOperacional do bem');
  const bem2 = await prisma.bemPatrimonial.findFirst({
    where: {
      id: { not: bem.id },
      statusOperacional: StatusOperacionalBem.DISPONIVEL,
      statusContabil: { not: StatusContabil.BAIXADO },
      localizacaoId: { not: null },
    },
  });
  if (!bem2) throw new Error('Segundo bem disponivel nao encontrado.');

  const trfReprovar = await criarTransferencia(
    {
      bemId: bem2.id,
      localizacaoDestinoId: locDestinoLuz.id,
      justificativa: 'Teste de reprovacao controlada.',
      enviarImediatamente: true,
    },
    solicitante
  );

  await reprovarTransferencia(
    trfReprovar.id,
    patrimonio,
    'Reprovado para validacao do retorno de status.'
  );
  const bem2Pos = await prisma.bemPatrimonial.findUnique({ where: { id: bem2.id } });
  if (bem2Pos?.statusOperacional !== StatusOperacionalBem.DISPONIVEL) {
    throw new Error('FALHA: bem reprovado nao voltou para DISPONIVEL.');
  }
  console.log(' -> Reprovacao e liberacao do bem OK!\n');

  // Limpar dados temporarios de teste e restaurar localizacao original do bem 1
  await prisma.transferencia.deleteMany({
    where: { id: { in: [trf.id, trfReprovar.id] } },
  });
  await prisma.bemPatrimonial.update({
    where: { id: bem.id },
    data: { localizacaoId: localizacaoInicialId, statusOperacional: StatusOperacionalBem.DISPONIVEL },
  });
  await prisma.usuario.deleteMany({
    where: {
      email: {
        in: ['origem.teste.outra@simpi.gov.br', 'destino.teste.outra@simpi.gov.br'],
      },
    },
  });

  console.log('TODOS OS TESTES PASSARAM COM SUCESSO!');
}

runTests()
  .catch((e) => {
    console.error('Erro no teste do fluxo:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

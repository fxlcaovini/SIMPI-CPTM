'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { UserSession } from '@/types/auth';
import {
  CheckCircle2,
  Truck,
  Send,
  AlertCircle,
  Clock,
  Info,
} from 'lucide-react';

interface Props {
  user: UserSession;
  transferenciaId: string;
  codigoProtocolo: string;
  status: string;
  solicitanteId: string;
  unidadeOrigemCodigo: string;
  unidadeDestinoCodigo: string;
}

export default function TransferenciaDetalheActions({
  user,
  transferenciaId,
  codigoProtocolo,
  status,
  solicitanteId,
  unidadeOrigemCodigo,
  unidadeDestinoCodigo,
}: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [modalAcao, setModalAcao] = useState<'REPROVAR' | 'CANCELAR' | null>(null);
  const [motivo, setMotivo] = useState('');
  const [erro, setErro] = useState<string | null>(null);

  const executarAcao = async (acao: string, motivoOuObservacao?: string) => {
    setLoading(true);
    setErro(null);

    try {
      const res = await fetch(`/api/transferencias/${transferenciaId}/acao`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ acao, motivoOuObservacao }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Erro ao executar ação.');
      }

      setModalAcao(null);
      setMotivo('');
      router.refresh();
    } catch (err: any) {
      setErro(err.message || 'Erro inesperado.');
    } finally {
      setLoading(false);
    }
  };

  const pertenceOrigem = user.unidadeCodigo === unidadeOrigemCodigo;
  const pertenceDestino = user.unidadeCodigo === unidadeDestinoCodigo;

  const podeEnviarRascunho =
    status === 'RASCUNHO' && user.id === solicitanteId;
  const podeValidarDFAS =
    status === 'AGUARDANDO_PATRIMONIO' && user.perfil === 'PATRIMONIO';
  const podeAprovarOrigem =
    status === 'AGUARDANDO_ORIGEM' && user.perfil === 'ORIGEM' && pertenceOrigem;
  const podeAprovarDestino =
    status === 'AGUARDANDO_DESTINO' && user.perfil === 'DESTINO' && pertenceDestino;
  const podeRetirarDFAL =
    status === 'AGUARDANDO_LOGISTICA' && user.perfil === 'LOGISTICA';
  const podeEntregarDFAL =
    status === 'EM_TRANSITO' && user.perfil === 'LOGISTICA';

  const podeReprovar =
    podeValidarDFAS || podeAprovarOrigem || podeAprovarDestino;

  const podeCancelar =
    [
      'RASCUNHO',
      'AGUARDANDO_PATRIMONIO',
      'AGUARDANDO_ORIGEM',
      'AGUARDANDO_DESTINO',
      'AGUARDANDO_LOGISTICA',
    ].includes(status) &&
    (user.id === solicitanteId || user.perfil === 'PATRIMONIO');

  const temAcaoAtiva =
    podeEnviarRascunho ||
    podeValidarDFAS ||
    podeAprovarOrigem ||
    podeAprovarDestino ||
    podeRetirarDFAL ||
    podeEntregarDFAL ||
    podeCancelar;

  const getProximoAtorMensagem = () => {
    switch (status) {
      case 'RASCUNHO':
        return {
          perfil: 'SOLICITANTE',
          texto: 'Aguardando o solicitante finalizar e enviar a solicitação para o Patrimônio (DFAS).',
        };
      case 'AGUARDANDO_PATRIMONIO':
        return {
          perfil: 'PATRIMONIO',
          texto: 'Aguardando validação patrimonial obrigatória pelo DFAS.',
        };
      case 'AGUARDANDO_ORIGEM':
        return {
          perfil: 'ORIGEM',
          texto: `Aguardando aprovação de liberação pelo gestor da unidade de origem (${unidadeOrigemCodigo}).`,
        };
      case 'AGUARDANDO_DESTINO':
        return {
          perfil: 'DESTINO',
          texto: `Aguardando aceite de recebimento pelo gestor da unidade de destino (${unidadeDestinoCodigo}).`,
        };
      case 'AGUARDANDO_LOGISTICA':
        return {
          perfil: 'LOGISTICA',
          texto: 'Aguardando confirmação de retirada física pelo Apoio Logístico (DFAL).',
        };
      case 'EM_TRANSITO':
        return {
          perfil: 'LOGISTICA',
          texto: 'Bem em trânsito. Aguardando confirmação de entrega física no destino (DFAL).',
        };
      case 'CONCLUIDA':
        return {
          perfil: 'CONCLUÍDA',
          texto: 'Transferência concluída. Localização do bem atualizada no destino.',
        };
      default:
        return null;
    }
  };

  const proximo = getProximoAtorMensagem();

  return (
    <div className="space-y-3">
      {erro && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{erro}</span>
        </div>
      )}

      {temAcaoAtiva ? (
        <div className="bg-white p-5 rounded-2xl border-2 border-primary-600 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="text-xs font-bold text-neutral-900 uppercase tracking-wider flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-primary-600" />
                Ação pendente para o seu perfil ({user.perfil})
              </span>
              <span className="text-[11px] text-neutral-500 block mt-0.5">
                Unidade do usuário: {user.unidadeCodigo} - {user.unidadeNome}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {podeReprovar && (
                <button
                  onClick={() => setModalAcao('REPROVAR')}
                  disabled={loading}
                  className="px-3.5 py-2 rounded-lg text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 transition"
                >
                  Reprovar
                </button>
              )}

              {podeCancelar && (
                <button
                  onClick={() => setModalAcao('CANCELAR')}
                  disabled={loading}
                  className="px-3.5 py-2 rounded-lg text-xs font-semibold text-neutral-700 bg-neutral-100 hover:bg-neutral-200 transition"
                >
                  Cancelar Solicitação
                </button>
              )}

              {podeEnviarRascunho && (
                <button
                  onClick={() => executarAcao('ENVIAR_PATRIMONIO')}
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg text-xs font-semibold text-white bg-primary-600 hover:bg-primary-700 transition"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{loading ? 'Enviando...' : 'Enviar para Patrimônio (DFAS)'}</span>
                </button>
              )}

              {podeValidarDFAS && (
                <button
                  onClick={() => executarAcao('VALIDAR_PATRIMONIO')}
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg text-xs font-semibold text-white bg-primary-600 hover:bg-primary-700 transition"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{loading ? 'Validando...' : 'Validar Patrimônio (DFAS)'}</span>
                </button>
              )}

              {podeAprovarOrigem && (
                <button
                  onClick={() => executarAcao('APROVAR_ORIGEM')}
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg text-xs font-semibold text-white bg-primary-600 hover:bg-primary-700 transition"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{loading ? 'Aprovando...' : 'Aprovar Liberação da Origem'}</span>
                </button>
              )}

              {podeAprovarDestino && (
                <button
                  onClick={() => executarAcao('APROVAR_DESTINO')}
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 transition"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{loading ? 'Aceitando...' : 'Aceitar Recebimento no Destino'}</span>
                </button>
              )}

              {podeRetirarDFAL && (
                <button
                  onClick={() => executarAcao('CONFIRMAR_RETIRADA')}
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg text-xs font-semibold text-white bg-neutral-800 hover:bg-neutral-900 transition"
                >
                  <Truck className="w-4 h-4" />
                  <span>{loading ? 'Registrando...' : 'Confirmar Retirada (DFAL)'}</span>
                </button>
              )}

              {podeEntregarDFAL && (
                <button
                  onClick={() => executarAcao('CONFIRMAR_ENTREGA')}
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 transition"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{loading ? 'Concluindo...' : 'Confirmar Entrega (DFAL)'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        proximo && (
          <div className="p-4 rounded-2xl border border-neutral-200 bg-white text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-neutral-700">
              <Info className="w-4 h-4 shrink-0 text-neutral-500" />
              <div>
                <span className="font-semibold block text-neutral-900">
                  Etapa atual: {proximo.perfil}
                </span>
                <span className="text-neutral-500">{proximo.texto}</span>
              </div>
            </div>
            <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-neutral-100 text-neutral-700 border border-neutral-200 self-start sm:self-auto shrink-0">
              Seu perfil: {user.perfil} (Unidade {user.unidadeCodigo})
            </span>
          </div>
        )
      )}

      {modalAcao && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-900/50 p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 space-y-4 border border-neutral-200">
            <div className="flex items-center gap-2 text-primary-600">
              <AlertCircle className="w-5 h-5" />
              <h3 className="text-sm font-bold uppercase tracking-wider">
                {modalAcao === 'REPROVAR' ? 'Reprovar Transferência' : 'Cancelar Transferência'}
              </h3>
            </div>

            <p className="text-xs text-neutral-600">
              Protocolo: <strong className="font-mono text-neutral-900">{codigoProtocolo}</strong>.
              Informe o motivo detalhado (mínimo 5 caracteres).
            </p>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Motivo / Justificativa
              </label>
              <textarea
                rows={3}
                required
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                placeholder="Informe o motivo técnico ou operacional..."
                className="w-full text-xs p-3 border border-neutral-300 rounded-lg focus:ring-2 focus:ring-primary-500/20 focus:border-primary-600 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setModalAcao(null);
                  setMotivo('');
                }}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-neutral-600 hover:bg-neutral-100 transition"
              >
                Voltar
              </button>
              <button
                type="button"
                onClick={() => executarAcao(modalAcao, motivo)}
                disabled={!motivo || motivo.trim().length < 5}
                className="px-5 py-2 rounded-lg text-xs font-semibold text-white bg-primary-600 hover:bg-primary-700 transition disabled:opacity-50"
              >
                Confirmar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

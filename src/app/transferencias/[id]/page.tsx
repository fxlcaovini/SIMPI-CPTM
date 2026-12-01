import { notFound, redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import {
  buscarTransferenciaPorId,
  listarPendenciasDoUsuario,
} from '@/lib/services/transferenciaService';
import Navbar from '@/components/Navbar';
import TransferenciaDetalheActions from '@/components/TransferenciaDetalheActions';
import TransferenciaStepper from '@/components/TransferenciaStepper';
import BotaoImprimirGuia from '@/components/BotaoImprimirGuia';
import {
  ContabilStatusBadge,
  OperacionalStatusBadge,
  PerfilBadge,
  TransferenciaStatusBadge,
} from '@/components/StatusBadge';
import Link from 'next/link';
import {
  ArrowLeft,
  Package,
  MapPin,
  FileText,
  CheckCircle2,
  User,
  History,
  Calendar,
  XCircle,
} from 'lucide-react';

interface TransferenciaDetalhePageProps {
  params: {
    id: string;
  };
}

export default async function TransferenciaDetalhePage({
  params,
}: TransferenciaDetalhePageProps) {
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  const { id } = params;
  const transferencia = await buscarTransferenciaPorId(id);

  if (!transferencia) {
    notFound();
  }

  const pendencias = await listarPendenciasDoUsuario(user);

  const formatarData = (data: Date) => {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(data));
  };

  return (
    <div className="min-h-screen bg-neutral-50 pb-16">
      <Navbar user={user} totalPendencias={pendencias.length} />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <div>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-500 hover:text-neutral-900 transition mb-3"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Voltar ao Painel</span>
          </Link>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-neutral-200">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-mono text-base font-bold text-neutral-900">
                  {transferencia.codigoProtocolo}
                </span>
                <TransferenciaStatusBadge status={transferencia.status} />
              </div>
              <p className="text-xs text-neutral-500 flex items-center gap-2">
                <Calendar className="w-3.5 h-3.5 text-neutral-400" />
                <span>Criada em {formatarData(transferencia.criadoEm)}</span>
                <span>•</span>
                <span>Solicitada por {transferencia.solicitante.nome}</span>
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <BotaoImprimirGuia transferenciaId={transferencia.id} />
              <div className="text-xs text-neutral-500 bg-neutral-50 px-3 py-2 rounded-lg border border-neutral-200">
                {transferencia.historicos.length} eventos registrados
              </div>
            </div>
          </div>
        </div>

        <TransferenciaStepper status={transferencia.status} />

        {transferencia.motivoEncerramento && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-2xl text-xs space-y-1">
            <div className="flex items-center gap-1.5 text-red-800 font-bold">
              <XCircle className="w-4 h-4" />
              <span>Motivo do Encerramento / Reprovação</span>
            </div>
            <p className="text-red-700">{transferencia.motivoEncerramento}</p>
          </div>
        )}

        <TransferenciaDetalheActions
          user={user}
          transferenciaId={transferencia.id}
          codigoProtocolo={transferencia.codigoProtocolo}
          status={transferencia.status}
          solicitanteId={transferencia.solicitanteId}
          unidadeOrigemCodigo={transferencia.localizacaoOrigem.unidadeCodigo}
          unidadeDestinoCodigo={transferencia.localizacaoDestino.unidadeCodigo}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white p-6 rounded-2xl border border-neutral-200 space-y-3">
            <div className="flex items-center gap-2 text-neutral-800 pb-2 border-b border-neutral-100">
              <Package className="w-4 h-4 text-primary-600" />
              <h2 className="text-xs font-bold uppercase tracking-wider">
                Bem Patrimonial
              </h2>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-neutral-500">Plaqueta / Reduzido:</span>
                <Link
                  href={`/bens/${transferencia.bem.id}`}
                  className="font-mono font-bold text-neutral-900 bg-neutral-100 hover:bg-neutral-200 px-2 py-0.5 rounded border border-neutral-200 transition"
                >
                  Plq. {transferencia.bem.plaqueta || 'S/N'} • Red. {transferencia.bem.reduzido}
                </Link>
              </div>

              <div>
                <span className="text-neutral-500 block">Descrição:</span>
                <span className="font-semibold text-neutral-900 mt-0.5 block">
                  {transferencia.bem.nome}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-neutral-500">Conta Contábil:</span>
                <span className="text-neutral-700">{transferencia.bem.contaContabil}</span>
              </div>

              <div className="pt-2 border-t border-neutral-100 flex items-center justify-between">
                <span className="text-neutral-500">Status do Bem:</span>
                <div className="flex items-center gap-1.5">
                  <ContabilStatusBadge status={transferencia.bem.statusContabil} />
                  <OperacionalStatusBadge status={transferencia.bem.statusOperacional} />
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-neutral-200 space-y-3">
            <div className="flex items-center gap-2 text-neutral-800 pb-2 border-b border-neutral-100">
              <MapPin className="w-4 h-4 text-primary-600" />
              <h2 className="text-xs font-bold uppercase tracking-wider">
                Trajeto da Movimentação
              </h2>
            </div>

            <div className="space-y-3 text-xs">
              <div className="bg-neutral-50 p-3 rounded-xl border border-neutral-200">
                <span className="text-[10px] font-bold uppercase text-neutral-400 block mb-0.5">
                  Origem (Unidade {transferencia.localizacaoOrigem.unidadeCodigo})
                </span>
                <div className="font-semibold text-neutral-900">
                  {transferencia.localizacaoOrigem.codigo} - {transferencia.localizacaoOrigem.nome}
                </div>
                {transferencia.localizacaoOrigem.parent && (
                  <div className="text-[11px] text-neutral-500 mt-0.5">
                    Unidade: {transferencia.localizacaoOrigem.parent.nome}
                  </div>
                )}
              </div>

              <div className="bg-neutral-50 p-3 rounded-xl border border-neutral-200">
                <span className="text-[10px] font-bold uppercase text-neutral-400 block mb-0.5">
                  Destino (Unidade {transferencia.localizacaoDestino.unidadeCodigo})
                </span>
                <div className="font-semibold text-neutral-900">
                  {transferencia.localizacaoDestino.codigo} - {transferencia.localizacaoDestino.nome}
                </div>
                {transferencia.localizacaoDestino.parent && (
                  <div className="text-[11px] text-neutral-500 mt-0.5">
                    Unidade: {transferencia.localizacaoDestino.parent.nome}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-neutral-200 space-y-2">
          <div className="flex items-center gap-2 text-neutral-800 pb-2 border-b border-neutral-100">
            <FileText className="w-4 h-4 text-primary-600" />
            <h2 className="text-xs font-bold uppercase tracking-wider">
              Justificativa da Solicitação
            </h2>
          </div>
          <p className="text-xs text-neutral-700 leading-relaxed whitespace-pre-line">
            {transferencia.justificativa}
          </p>
        </div>

        <div className="bg-white p-6 sm:p-8 rounded-2xl border border-neutral-200 space-y-6">
          <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
            <div className="flex items-center gap-2 text-neutral-900">
              <History className="w-4 h-4 text-primary-600" />
              <h2 className="text-xs font-bold uppercase tracking-wider">
                Histórico Imutável (Rastreabilidade)
              </h2>
            </div>
            <span className="text-xs text-neutral-400">Ordem cronológica</span>
          </div>

          <div className="relative pl-6 sm:pl-8 space-y-6 before:absolute before:left-3 sm:before:left-4 before:top-2 before:bottom-2 before:w-0.5 before:bg-neutral-200">
            {transferencia.historicos.map((h, index) => {
              const isLast = index === transferencia.historicos.length - 1;
              const isReprovada =
                h.tipoEvento === 'REPROVADA' || h.tipoEvento === 'CANCELADA';

              return (
                <div key={h.id} className="relative">
                  <div
                    className={`absolute -left-6 sm:-left-8 top-1 w-6 sm:w-8 h-6 sm:h-8 rounded-full flex items-center justify-center ring-4 ring-white ${
                      isReprovada
                        ? 'bg-red-600 text-white'
                        : isLast
                        ? 'bg-primary-600 text-white'
                        : 'bg-neutral-100 text-neutral-600 border border-neutral-300'
                    }`}
                  >
                    {isReprovada ? (
                      <XCircle className="w-3.5 h-3.5" />
                    ) : isLast ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <span className="text-[10px] font-bold">{index + 1}</span>
                    )}
                  </div>

                  <div className="bg-neutral-50 p-4 rounded-xl border border-neutral-200 space-y-2">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs text-neutral-900">
                          {h.tipoEvento}
                        </span>
                        <PerfilBadge perfil={h.perfilAtor} />
                      </div>
                      <span className="text-[11px] text-neutral-400 font-mono">
                        {formatarData(h.ocorridoEm)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500">
                      <User className="w-3 h-3 text-neutral-400" />
                      <span>{h.usuario.nome}</span>
                      <span>•</span>
                      <span className="font-mono text-[11px]">
                        {h.statusAnterior ? `${h.statusAnterior} → ` : ''}
                        <strong>{h.statusNovo}</strong>
                      </span>
                    </div>

                    {h.observacao && (
                      <div className="text-xs text-neutral-700 bg-white p-2.5 rounded-lg border border-neutral-200 italic">
                        &quot;{h.observacao}&quot;
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
}

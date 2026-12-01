import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import Navbar from '@/components/Navbar';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  MapPin,
  Search,
  Filter,
  Layers,
} from 'lucide-react';
import {
  listarPendenciasDoUsuario,
  listarTransferencias,
} from '@/lib/services/transferenciaService';
import { StatusTransferencia } from '@prisma/client';
import { TransferenciaStatusBadge } from '@/components/StatusBadge';

interface TransferenciasPageProps {
  searchParams?: {
    status?: string;
    q?: string;
  };
}

export default async function TransferenciasPage({
  searchParams,
}: TransferenciasPageProps) {
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  const statusParam = searchParams?.status as StatusTransferencia | undefined;
  const statusValido =
    statusParam && Object.values(StatusTransferencia).includes(statusParam)
      ? statusParam
      : undefined;
  const q = searchParams?.q?.trim() || '';

  const [pendencias, transferencias] = await Promise.all([
    listarPendenciasDoUsuario(user),
    listarTransferencias({ status: statusValido, termoBusca: q }),
  ]);

  const statusFiltros: { label: string; valor?: StatusTransferencia }[] = [
    { label: 'Todas' },
    { label: 'Patrimônio (DFAS)', valor: 'AGUARDANDO_PATRIMONIO' },
    { label: 'Aguardando Origem', valor: 'AGUARDANDO_ORIGEM' },
    { label: 'Aguardando Destino', valor: 'AGUARDANDO_DESTINO' },
    { label: 'Aguardando Logística', valor: 'AGUARDANDO_LOGISTICA' },
    { label: 'Em Trânsito', valor: 'EM_TRANSITO' },
    { label: 'Concluídas', valor: 'CONCLUIDA' },
    { label: 'Reprovadas', valor: 'REPROVADA' },
  ];

  return (
    <div className="min-h-screen bg-neutral-50 pb-16">
      <Navbar user={user} totalPendencias={pendencias.length} />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-500 hover:text-neutral-900 transition mb-3"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Voltar ao Painel</span>
            </Link>
            <h1 className="text-2xl font-bold text-neutral-900 tracking-tight">
              Central de Transferências
            </h1>
            <p className="text-xs text-neutral-500 mt-1">
              Consulte, filtre e acompanhe todas as movimentações patrimoniais
            </p>
          </div>

          <Link
            href="/transferencias/nova"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-primary-600 text-white text-xs font-semibold hover:bg-primary-700 transition self-start sm:self-auto"
          >
            <span>+ Nova Transferência</span>
          </Link>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-neutral-200 space-y-3">
          <form method="GET" className="flex items-center gap-2">
            {statusValido && <input type="hidden" name="status" value={statusValido} />}
            <div className="relative flex-1">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-400">
                <Search className="w-4 h-4" />
              </div>
              <input
                type="text"
                name="q"
                defaultValue={q}
                placeholder="Buscar por protocolo, plaqueta, reduzido, nome do bem ou localização..."
                className="w-full pl-10 pr-4 py-2.5 text-xs border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-600 text-neutral-900"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2.5 rounded-lg bg-neutral-800 text-white text-xs font-semibold hover:bg-neutral-900 transition"
            >
              Buscar
            </button>
            {q && (
              <Link
                href={statusValido ? `/transferencias?status=${statusValido}` : '/transferencias'}
                className="px-3 py-2.5 rounded-lg text-xs text-neutral-600 hover:bg-neutral-100 transition"
              >
                Limpar
              </Link>
            )}
          </form>

          <div className="flex flex-wrap items-center gap-1.5 pt-3 border-t border-neutral-100 text-xs">
            <span className="text-neutral-500 font-medium mr-1 text-[11px] flex items-center gap-1">
              <Filter className="w-3 h-3" /> Status:
            </span>
            {statusFiltros.map((f) => {
              const isSelected = (!statusValido && !f.valor) || statusValido === f.valor;
              const params = new URLSearchParams();
              if (f.valor) params.set('status', f.valor);
              if (q) params.set('q', q);
              const href = params.toString()
                ? `/transferencias?${params.toString()}`
                : '/transferencias';

              return (
                <Link
                  key={f.label}
                  href={href}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition ${
                    isSelected
                      ? 'bg-primary-600 text-white'
                      : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                  }`}
                >
                  {f.label}
                </Link>
              );
            })}
          </div>
        </div>

        {transferencias.length === 0 ? (
          <div className="bg-white p-14 rounded-2xl border border-neutral-200 text-center">
            <Layers className="w-10 h-10 text-neutral-300 mx-auto mb-3" />
            <h3 className="text-sm font-bold text-neutral-800">
              Nenhuma transferência encontrada
            </h3>
            <p className="text-xs text-neutral-400 mt-1">
              Tente redefinir a busca ou limpar os filtros de status.
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-neutral-200 divide-y divide-neutral-100 overflow-hidden">
            <div className="px-6 py-4 bg-neutral-50/50 border-b border-neutral-100 text-xs font-semibold text-neutral-600">
              {transferencias.length}{' '}
              {transferencias.length === 1 ? 'registro encontrado' : 'registros encontrados'}
            </div>

            {transferencias.map((trf) => (
              <div
                key={trf.id}
                className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-neutral-50/70 transition"
              >
                <div className="space-y-1.5 flex-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-neutral-100 text-neutral-800 border border-neutral-200">
                      {trf.codigoProtocolo}
                    </span>
                    <TransferenciaStatusBadge status={trf.status} />
                    <span className="text-xs text-neutral-400">
                      Solicitado por {trf.solicitante.nome}
                    </span>
                  </div>

                  <h3 className="text-sm font-semibold text-neutral-900">
                    [Plq. {trf.bem.plaqueta || 'S/N'} | Red. {trf.bem.reduzido}] {trf.bem.nome}
                  </h3>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-neutral-500">
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-neutral-400" />
                      De: {trf.localizacaoOrigem.codigo} - {trf.localizacaoOrigem.nome}
                    </span>
                    <span>→</span>
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-primary-600" />
                      Para: {trf.localizacaoDestino.codigo} - {trf.localizacaoDestino.nome}
                    </span>
                  </div>
                </div>

                <Link
                  href={`/transferencias/${trf.id}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-white text-neutral-700 hover:bg-primary-600 hover:text-white transition border border-neutral-200 shrink-0"
                >
                  <span>Ver Detalhes</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

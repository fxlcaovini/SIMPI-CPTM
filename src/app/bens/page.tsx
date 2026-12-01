import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import Navbar from '@/components/Navbar';
import Link from 'next/link';
import {
  Search,
  MapPin,
  Building2,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Package,
  User,
} from 'lucide-react';
import {
  listarBensPaginados,
  listarPendenciasDoUsuario,
} from '@/lib/services/transferenciaService';
import { StatusContabil } from '@prisma/client';
import {
  ContabilStatusBadge,
  OperacionalStatusBadge,
} from '@/components/StatusBadge';

interface BensPageProps {
  searchParams?: {
    q?: string;
    statusContabil?: string;
    page?: string;
  };
}

export default async function BensPage({ searchParams }: BensPageProps) {
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  const q = searchParams?.q?.trim() || '';
  const statusParam = searchParams?.statusContabil as StatusContabil | undefined;
  const statusContabil =
    statusParam && Object.values(StatusContabil).includes(statusParam)
      ? statusParam
      : undefined;
  const page = Math.max(1, Number(searchParams?.page || 1) || 1);

  const [pendencias, resultado] = await Promise.all([
    listarPendenciasDoUsuario(user),
    listarBensPaginados({ q, statusContabil, page, pageSize: 25 }),
  ]);

  const { items: bens, total, totalPages } = resultado;

  const buildPageHref = (targetPage: number) => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (statusContabil) params.set('statusContabil', statusContabil);
    params.set('page', String(targetPage));
    return `/bens?${params.toString()}`;
  };

  const statusTabs: { label: string; value?: StatusContabil }[] = [
    { label: 'Todos' },
    { label: 'Normal', value: 'NORMAL' },
    { label: 'Depreciado', value: 'DEPRECIADO' },
    { label: 'Baixado', value: 'BAIXADO' },
  ];

  return (
    <div className="min-h-screen bg-neutral-50 pb-16">
      <Navbar user={user} totalPendencias={pendencias.length} />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-neutral-900 tracking-tight">
              Consulta de Bens Patrimoniais
            </h1>
            <p className="text-xs text-neutral-500 mt-1">
              Pesquisa paginada no servidor por plaqueta, reduzido, nome, localização ou centro de custo
            </p>
          </div>

          <Link
            href="/transferencias/nova"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-primary-600 text-white font-semibold text-xs hover:bg-primary-700 transition self-start sm:self-auto"
          >
            <span>+ Nova Transferência</span>
          </Link>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-neutral-200 space-y-4">
          <form method="GET" className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            {statusContabil && (
              <input type="hidden" name="statusContabil" value={statusContabil} />
            )}
            <div className="relative flex-1">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-400">
                <Search className="w-4 h-4" />
              </div>
              <input
                type="text"
                name="q"
                defaultValue={q}
                placeholder="Buscar por plaqueta, reduzido, nome do bem, localização (código ou nome) ou centro de custo..."
                className="w-full pl-10 pr-4 py-2.5 text-xs border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-600 text-neutral-900"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="px-4 py-2.5 rounded-lg bg-neutral-800 text-white text-xs font-semibold hover:bg-neutral-900 transition"
              >
                Buscar
              </button>
              {(q || statusContabil) && (
                <Link
                  href="/bens"
                  className="px-3 py-2.5 rounded-lg text-xs text-neutral-600 hover:bg-neutral-100 transition"
                >
                  Limpar
                </Link>
              )}
            </div>
          </form>

          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-neutral-100 text-xs">
            <span className="text-neutral-500 font-medium mr-1">Status contábil:</span>
            {statusTabs.map((tab) => {
              const selected = (!statusContabil && !tab.value) || statusContabil === tab.value;
              const params = new URLSearchParams();
              if (q) params.set('q', q);
              if (tab.value) params.set('statusContabil', tab.value);
              const href = params.toString() ? `/bens?${params.toString()}` : '/bens';

              return (
                <Link
                  key={tab.label}
                  href={href}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition ${
                    selected
                      ? 'bg-primary-600 text-white'
                      : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                  }`}
                >
                  {tab.label}
                </Link>
              );
            })}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-neutral-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-neutral-100 flex items-center justify-between text-xs text-neutral-600">
            <span className="font-semibold">
              {total.toLocaleString('pt-BR')}{' '}
              {total === 1 ? 'bem encontrado' : 'bens encontrados'}
            </span>
            <span>
              Página {resultado.page} de {totalPages.toLocaleString('pt-BR')}
            </span>
          </div>

          {bens.length === 0 ? (
            <div className="p-14 text-center">
              <Package className="w-10 h-10 text-neutral-300 mx-auto mb-3" />
              <p className="text-sm font-semibold text-neutral-700">
                Nenhum bem patrimonial encontrado.
              </p>
              <p className="text-xs text-neutral-400 mt-1">
                Tente alterar os termos da busca ou limpar os filtros.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-neutral-100">
              {bens.map((bem) => {
                const trfAtiva = bem.transferencias[0];
                const ehBaixado = bem.statusContabil === 'BAIXADO';
                const podeTransferir =
                  !ehBaixado &&
                  bem.statusOperacional === 'DISPONIVEL' &&
                  Boolean(bem.localizacaoId) &&
                  !trfAtiva;

                return (
                  <div
                    key={bem.id}
                    className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-neutral-50/70 transition"
                  >
                    <div className="space-y-2 flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/bens/${bem.id}`}
                          className="font-mono text-xs font-semibold bg-neutral-100 hover:bg-neutral-200 text-neutral-800 px-2.5 py-0.5 rounded border border-neutral-200 transition"
                        >
                          Plq. {bem.plaqueta || 'S/N'} • Red. {bem.reduzido}
                        </Link>
                        <ContabilStatusBadge status={bem.statusContabil} />
                        <OperacionalStatusBadge status={bem.statusOperacional} />
                      </div>

                      <Link
                        href={`/bens/${bem.id}`}
                        className="text-sm font-semibold text-neutral-900 hover:text-primary-600 transition block truncate"
                      >
                        {bem.nome}
                      </Link>

                      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-neutral-500">
                        <span className="flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                          {bem.localizacao
                            ? `${bem.localizacao.codigo} - ${bem.localizacao.nome}`
                            : 'Sem localização cadastrada'}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <Building2 className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                          {bem.centroCusto
                            ? `${bem.centroCusto.codigo}${bem.centroCusto.sigla ? ` (${bem.centroCusto.sigla})` : ''} - ${bem.centroCusto.nome}`
                            : 'Centro de custo não vinculado'}
                        </span>
                        {bem.funcionarioDetentor && (
                          <span className="flex items-center gap-1.5">
                            <User className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                            {bem.funcionarioDetentor.nome}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {ehBaixado ? (
                        <span className="text-[11px] font-medium text-neutral-400 px-3 py-2 rounded-lg bg-neutral-100 border border-neutral-200">
                          Baixado (bloqueado)
                        </span>
                      ) : trfAtiva ? (
                        <Link
                          href={`/transferencias/${trfAtiva.id}`}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-amber-50 text-amber-800 hover:bg-amber-100 transition border border-amber-200"
                        >
                          <span>Ver {trfAtiva.codigoProtocolo}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      ) : podeTransferir ? (
                        <Link
                          href={`/transferencias/nova?bemId=${bem.id}`}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-white text-primary-600 hover:bg-primary-600 hover:text-white transition border border-primary-300"
                        >
                          <span>Solicitar Transferência</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      ) : (
                        <span className="text-[11px] font-medium text-neutral-400 px-3 py-2 rounded-lg bg-neutral-100 border border-neutral-200">
                          Sem localização
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {totalPages > 1 && (
            <div className="px-6 py-4 border-t border-neutral-100 flex items-center justify-between bg-neutral-50/50">
              <Link
                href={buildPageHref(Math.max(1, resultado.page - 1))}
                aria-disabled={resultado.page <= 1}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border text-xs font-semibold transition ${
                  resultado.page <= 1
                    ? 'pointer-events-none opacity-40 border-neutral-200 text-neutral-400 bg-white'
                    : 'border-neutral-300 text-neutral-700 bg-white hover:bg-neutral-100'
                }`}
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Anterior</span>
              </Link>

              <span className="text-xs text-neutral-600 font-medium">
                Página {resultado.page} de {totalPages.toLocaleString('pt-BR')}
              </span>

              <Link
                href={buildPageHref(Math.min(totalPages, resultado.page + 1))}
                aria-disabled={resultado.page >= totalPages}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border text-xs font-semibold transition ${
                  resultado.page >= totalPages
                    ? 'pointer-events-none opacity-40 border-neutral-200 text-neutral-400 bg-white'
                    : 'border-neutral-300 text-neutral-700 bg-white hover:bg-neutral-100'
                }`}
              >
                <span>Próxima</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

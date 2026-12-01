import { notFound, redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import Navbar from '@/components/Navbar';
import Link from 'next/link';
import {
  ArrowLeft,
  Building2,
  Calendar,
  History,
  MapPin,
  PlusCircle,
  ArrowRight,
  User,
} from 'lucide-react';
import { listarPendenciasDoUsuario } from '@/lib/services/transferenciaService';
import {
  ContabilStatusBadge,
  OperacionalStatusBadge,
  TransferenciaStatusBadge,
} from '@/components/StatusBadge';

interface BemDetalhePageProps {
  params: {
    id: string;
  };
}

export default async function BemDetalhePage({ params }: BemDetalhePageProps) {
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  const { id } = params;

  const bem = await prisma.bemPatrimonial.findUnique({
    where: { id },
    include: {
      centroCusto: true,
      localizacao: { include: { parent: true } },
      funcionarioDetentor: true,
      transferencias: {
        include: {
          localizacaoOrigem: { include: { parent: true } },
          localizacaoDestino: { include: { parent: true } },
          solicitante: { select: { nome: true } },
        },
        orderBy: { criadoEm: 'desc' },
      },
    },
  });

  if (!bem) {
    notFound();
  }

  const pendencias = await listarPendenciasDoUsuario(user);

  const transferenciaAtiva = bem.transferencias.find(
    (t) => !['CONCLUIDA', 'REPROVADA', 'CANCELADA'].includes(t.status)
  );
  const ehBaixado = bem.statusContabil === 'BAIXADO';
  const podeTransferir =
    !ehBaixado &&
    bem.statusOperacional === 'DISPONIVEL' &&
    Boolean(bem.localizacaoId) &&
    !transferenciaAtiva;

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
            href="/bens"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-500 hover:text-neutral-900 transition mb-3"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Voltar ao Catálogo de Bens</span>
          </Link>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-neutral-200">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-bold text-neutral-800 bg-neutral-100 px-3 py-1 rounded-lg border border-neutral-200">
                  Plaqueta: {bem.plaqueta || 'S/N'} • Reduzido: {bem.reduzido}
                </span>
                <ContabilStatusBadge status={bem.statusContabil} />
                <OperacionalStatusBadge status={bem.statusOperacional} />
              </div>
              <h1 className="text-xl font-bold text-neutral-900">{bem.nome}</h1>
              <p className="text-xs text-neutral-500">
                Conta Contábil: {bem.contaContabil}
              </p>
            </div>

            <div className="shrink-0">
              {ehBaixado ? (
                <span className="inline-block px-4 py-2 rounded-lg bg-red-50 text-red-700 border border-red-200 text-xs font-semibold">
                  Transferência bloqueada (Bem Baixado)
                </span>
              ) : transferenciaAtiva ? (
                <Link
                  href={`/transferencias/${transferenciaAtiva.id}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition"
                >
                  <span>Ver Protocolo ({transferenciaAtiva.codigoProtocolo})</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              ) : podeTransferir ? (
                <Link
                  href={`/transferencias/nova?bemId=${bem.id}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-xs font-semibold transition"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>Solicitar Transferência</span>
                </Link>
              ) : (
                <span className="inline-block px-4 py-2 rounded-lg bg-neutral-100 text-neutral-500 border border-neutral-200 text-xs font-semibold">
                  Sem localização para transferência
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Lotação e Responsabilidade */}
        <div className="bg-white p-6 rounded-2xl border border-neutral-200 space-y-4">
          <h2 className="text-xs font-bold uppercase tracking-wider text-neutral-700 pb-2 border-b border-neutral-100">
            Lotação Física, Centro de Custo e Detentor
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="bg-neutral-50 p-4 rounded-xl border border-neutral-200 space-y-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-primary-600" />
                Localização Física
              </span>
              {bem.localizacao ? (
                <>
                  <div className="font-semibold text-neutral-900 text-sm">
                    {bem.localizacao.codigo} - {bem.localizacao.nome}
                  </div>
                  <span className="text-[11px] text-neutral-500 block">
                    Unidade {bem.localizacao.unidadeCodigo}
                    {bem.localizacao.parent ? ` - ${bem.localizacao.parent.nome}` : ''}
                  </span>
                </>
              ) : (
                <span className="text-neutral-500 block">Não informada</span>
              )}
            </div>

            <div className="bg-neutral-50 p-4 rounded-xl border border-neutral-200 space-y-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-neutral-600" />
                Centro de Custo
              </span>
              {bem.centroCusto ? (
                <>
                  <div className="font-semibold text-neutral-900 text-sm">
                    {bem.centroCusto.nome}
                  </div>
                  <span className="text-[11px] text-neutral-500 block">
                    Código: {bem.centroCusto.codigo}
                    {bem.centroCusto.sigla ? ` • Sigla: ${bem.centroCusto.sigla}` : ''}
                  </span>
                </>
              ) : (
                <span className="text-neutral-500 block">Não vinculado ao cadastro ativo</span>
              )}
            </div>

            <div className="bg-neutral-50 p-4 rounded-xl border border-neutral-200 space-y-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-neutral-600" />
                Funcionário Detentor
              </span>
              {bem.funcionarioDetentor ? (
                <>
                  <div className="font-semibold text-neutral-900 text-sm">
                    {bem.funcionarioDetentor.nome}
                  </div>
                  <span className="text-[11px] text-neutral-500 block font-mono">
                    Matrícula: {bem.funcionarioDetentor.codigo}
                  </span>
                </>
              ) : (
                <span className="text-neutral-500 block">Não informado</span>
              )}
            </div>
          </div>
        </div>

        {/* Rastreabilidade Histórica Contínua */}
        <div className="bg-white rounded-2xl border border-neutral-200 overflow-hidden">
          <div className="p-6 border-b border-neutral-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-primary-600" />
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-neutral-800">
                  Histórico de Movimentações
                </h2>
                <p className="text-[11px] text-neutral-500 mt-0.5">
                  Rastreabilidade contínua de todas as transferências deste bem
                </p>
              </div>
            </div>
            <span className="text-xs font-semibold bg-neutral-100 text-neutral-700 px-2.5 py-1 rounded-full border border-neutral-200">
              {bem.transferencias.length}{' '}
              {bem.transferencias.length === 1 ? 'movimentação' : 'movimentações'}
            </span>
          </div>

          {bem.transferencias.length === 0 ? (
            <div className="p-12 text-center">
              <History className="w-10 h-10 text-neutral-300 mx-auto mb-3" />
              <p className="text-sm font-semibold text-neutral-700">
                Nenhuma transferência registrada para este bem.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-neutral-100">
              {bem.transferencias.map((trf) => (
                <div
                  key={trf.id}
                  className="p-5 hover:bg-neutral-50/70 transition flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 flex-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-neutral-100 text-neutral-800 border border-neutral-200">
                        {trf.codigoProtocolo}
                      </span>
                      <TransferenciaStatusBadge status={trf.status} />
                      <span className="text-xs text-neutral-400 flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        {formatarData(trf.criadoEm)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-600">
                      <span>
                        De: <strong>{trf.localizacaoOrigem.codigo}</strong> ({trf.localizacaoOrigem.nome})
                      </span>
                      <span>→</span>
                      <span>
                        Para: <strong>{trf.localizacaoDestino.codigo}</strong> ({trf.localizacaoDestino.nome})
                      </span>
                    </div>

                    <p className="text-xs text-neutral-500 italic">
                      &quot;{trf.justificativa}&quot;
                    </p>
                  </div>

                  <Link
                    href={`/transferencias/${trf.id}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-white hover:bg-primary-600 hover:text-white text-neutral-700 transition border border-neutral-200 shrink-0"
                  >
                    <span>Ver Timeline</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import Navbar from '@/components/Navbar';
import Link from 'next/link';
import {
  Clock,
  ArrowRightLeft,
  CheckCircle2,
  Plus,
  Package,
  ArrowRight,
  MapPin,
} from 'lucide-react';
import { listarPendenciasDoUsuario } from '@/lib/services/transferenciaService';
import { TransferenciaStatusBadge } from '@/components/StatusBadge';

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  const [pendencias, totalEmTransito, totalConcluidas, totalBensDisponiveis, transferenciasRecentes] =
    await Promise.all([
      listarPendenciasDoUsuario(user),
      prisma.transferencia.count({ where: { status: 'EM_TRANSITO' } }),
      prisma.transferencia.count({ where: { status: 'CONCLUIDA' } }),
      prisma.bemPatrimonial.count({
        where: { statusOperacional: 'DISPONIVEL', statusContabil: { not: 'BAIXADO' } },
      }),
      prisma.transferencia.findMany({
        take: 6,
        orderBy: { atualizadoEm: 'desc' },
        include: {
          bem: true,
          localizacaoOrigem: true,
          localizacaoDestino: true,
          solicitante: { select: { nome: true } },
        },
      }),
    ]);

  const formatarData = (data: Date) => {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(data));
  };

  return (
    <div className="min-h-screen bg-neutral-50 pb-16">
      <Navbar user={user} totalPendencias={pendencias.length} />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-neutral-900 tracking-tight">
              Painel Patrimonial
            </h1>
            <p className="text-xs text-neutral-500 mt-1">
              {user.nome} • Perfil {user.perfil} • {user.localizacaoCodigo} ({user.localizacaoNome})
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/bens"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-700 text-xs font-semibold transition"
            >
              <Package className="w-3.5 h-3.5 text-neutral-600" />
              <span>Consultar Bens ({totalBensDisponiveis.toLocaleString('pt-BR')} ativos)</span>
            </Link>

            <Link
              href="/transferencias/nova"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-xs font-semibold transition"
            >
              <Plus className="w-4 h-4" />
              <span>Nova Transferência</span>
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          <Link
            href="/pendencias"
            className="group bg-white p-6 rounded-2xl border border-neutral-200 hover:border-primary-400 transition flex items-center justify-between"
          >
            <div>
              <span className="text-xs font-semibold text-neutral-500 uppercase tracking-wider block">
                Minhas Pendências
              </span>
              <p className="text-3xl font-bold text-neutral-900 mt-2 group-hover:text-primary-600 transition">
                {pendencias.length}
              </p>
              <span className="text-[11px] text-neutral-500 block mt-1">
                Aguardando ação ({user.perfil})
              </span>
            </div>
            <div className="w-11 h-11 rounded-xl bg-primary-50 text-primary-600 flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
          </Link>

          <Link
            href="/transferencias?status=EM_TRANSITO"
            className="group bg-white p-6 rounded-2xl border border-neutral-200 hover:border-neutral-400 transition flex items-center justify-between"
          >
            <div>
              <span className="text-xs font-semibold text-neutral-500 uppercase tracking-wider block">
                Em Trânsito (DFAL)
              </span>
              <p className="text-3xl font-bold text-neutral-900 mt-2">
                {totalEmTransito}
              </p>
              <span className="text-[11px] text-neutral-500 block mt-1">
                Retirados pela logística
              </span>
            </div>
            <div className="w-11 h-11 rounded-xl bg-neutral-100 text-neutral-700 flex items-center justify-center">
              <ArrowRightLeft className="w-5 h-5" />
            </div>
          </Link>

          <Link
            href="/transferencias?status=CONCLUIDA"
            className="group bg-white p-6 rounded-2xl border border-neutral-200 hover:border-neutral-400 transition flex items-center justify-between"
          >
            <div>
              <span className="text-xs font-semibold text-neutral-500 uppercase tracking-wider block">
                Concluídas
              </span>
              <p className="text-3xl font-bold text-neutral-900 mt-2">
                {totalConcluidas}
              </p>
              <span className="text-[11px] text-neutral-500 block mt-1">
                Entregues e atualizadas
              </span>
            </div>
            <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </Link>
        </div>

        <div className="bg-white rounded-2xl border border-neutral-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-neutral-100 flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-neutral-700">
              Movimentações Recentes
            </h2>
            <Link
              href="/transferencias"
              className="text-xs font-semibold text-primary-600 hover:text-primary-700 flex items-center gap-1"
            >
              <span>Ver todas</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {transferenciasRecentes.length === 0 ? (
            <div className="p-14 text-center">
              <p className="text-sm font-semibold text-neutral-700">
                Nenhuma transferência registrada no sistema ainda.
              </p>
              <p className="text-xs text-neutral-400 mt-1">
                Clique em &quot;Nova Transferência&quot; para iniciar uma movimentação.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-neutral-100">
              {transferenciasRecentes.map((trf) => (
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
                        {formatarData(trf.criadoEm)} • por {trf.solicitante.nome}
                      </span>
                    </div>

                    <h3 className="text-sm font-semibold text-neutral-900">
                      [Plq. {trf.bem.plaqueta || 'S/N'} | Red. {trf.bem.reduzido}] {trf.bem.nome}
                    </h3>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-500">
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
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white text-neutral-700 hover:bg-primary-600 hover:text-white transition border border-neutral-200 shrink-0"
                  >
                    <span>Detalhes</span>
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

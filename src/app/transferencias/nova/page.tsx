import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import Navbar from '@/components/Navbar';
import NovaTransferenciaForm, {
  BemSelecionavel,
  LocalizacaoSelecionavel,
} from '@/components/NovaTransferenciaForm';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import {
  listarBensPaginados,
  listarPendenciasDoUsuario,
} from '@/lib/services/transferenciaService';

interface NovaTransferenciaPageProps {
  searchParams?: {
    bemId?: string;
  };
}

function mapBem(b: any): BemSelecionavel {
  return {
    id: b.id,
    reduzido: b.reduzido,
    plaqueta: b.plaqueta,
    nome: b.nome,
    statusContabil: b.statusContabil,
    localizacaoId: b.localizacao.id,
    localizacaoCodigo: b.localizacao.codigo,
    localizacaoNome: b.localizacao.nome,
    unidadeCodigo: b.localizacao.unidadeCodigo,
    unidadeNome: b.localizacao.parent?.nome || b.localizacao.nome,
  };
}

export default async function NovaTransferenciaPage({
  searchParams,
}: NovaTransferenciaPageProps) {
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  const [pendencias, bensResp, localizacoes] = await Promise.all([
    listarPendenciasDoUsuario(user),
    listarBensPaginados({ apenasDisponiveis: true, page: 1, pageSize: 25 }),
    prisma.localizacao.findMany({
      where: { ativo: true },
      include: { parent: { select: { nome: true } } },
      orderBy: { codigo: 'asc' },
      take: 50,
    }),
  ]);

  let initialSelectedBem: BemSelecionavel | null = null;
  let bemBloqueadoMotivo: string | null = null;

  if (searchParams?.bemId) {
    const bemParam = await prisma.bemPatrimonial.findUnique({
      where: { id: searchParams.bemId },
      include: { localizacao: { include: { parent: true } } },
    });
    if (bemParam) {
      if (bemParam.statusContabil === 'BAIXADO') {
        bemBloqueadoMotivo = `O bem Reduzido ${bemParam.reduzido} está com status BAIXADO e não pode ser transferido.`;
      } else if (bemParam.statusOperacional !== 'DISPONIVEL') {
        bemBloqueadoMotivo = `O bem Reduzido ${bemParam.reduzido} já está EM_TRANSFERENCIA.`;
      } else if (!bemParam.localizacao) {
        bemBloqueadoMotivo = `O bem Reduzido ${bemParam.reduzido} não possui localização física cadastrada.`;
      } else {
        initialSelectedBem = mapBem(bemParam);
      }
    }
  }

  const initialBens: BemSelecionavel[] = bensResp.items
    .filter((b) => b.localizacao)
    .map(mapBem);

  const initialLocalizacoes: LocalizacaoSelecionavel[] = localizacoes.map((l) => ({
    id: l.id,
    codigo: l.codigo,
    nome: l.nome,
    nivel: l.nivel,
    unidadeCodigo: l.unidadeCodigo,
    parentNome: l.parent?.nome || null,
  }));

  return (
    <div className="min-h-screen bg-neutral-50 pb-16">
      <Navbar user={user} totalPendencias={pendencias.length} />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <div>
          <Link
            href="/bens"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-500 hover:text-neutral-900 transition mb-3"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Voltar para Consulta de Bens</span>
          </Link>

          <h1 className="text-2xl font-bold text-neutral-900 tracking-tight">
            Nova Solicitação de Transferência
          </h1>
          <p className="text-xs text-neutral-500 mt-1">
            Selecione o bem e a localização física real de destino. O processo seguirá o fluxo Patrimônio (DFAS) → Origem → Destino → Logística (DFAL).
          </p>
        </div>

        {bemBloqueadoMotivo && (
          <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs font-medium">
            {bemBloqueadoMotivo}
          </div>
        )}

        <NovaTransferenciaForm
          initialBens={initialBens}
          initialLocalizacoes={initialLocalizacoes}
          initialSelectedBem={initialSelectedBem}
        />
      </main>
    </div>
  );
}

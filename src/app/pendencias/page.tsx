import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import Navbar from '@/components/Navbar';
import PendenciasList from '@/components/PendenciasList';
import { listarPendenciasDoUsuario } from '@/lib/services/transferenciaService';

export default async function PendenciasPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  const pendencias = await listarPendenciasDoUsuario(user);

  const getDescricaoFila = (perfil: string) => {
    switch (perfil) {
      case 'SOLICITANTE':
        return 'Seus rascunhos de transferência salvos aguardando envio.';
      case 'PATRIMONIO':
        return 'Transferências pendentes de validação técnica pelo Patrimônio (DFAS).';
      case 'ORIGEM':
        return `Movimentações aguardando liberação da sua unidade (${user.unidadeCodigo} - ${user.unidadeNome}).`;
      case 'DESTINO':
        return `Movimentações aguardando aceite na sua unidade (${user.unidadeCodigo} - ${user.unidadeNome}).`;
      case 'LOGISTICA':
        return 'Transferências aprovadas para confirmação de retirada física e entrega (DFAL).';
      default:
        return 'Fila de itens pendentes de ação.';
    }
  };

  const pendenciasFormatadas = pendencias.map((p) => ({
    id: p.id,
    codigoProtocolo: p.codigoProtocolo,
    status: p.status,
    justificativa: p.justificativa,
    criadoEm: p.criadoEm,
    bem: {
      id: p.bem.id,
      reduzido: p.bem.reduzido,
      plaqueta: p.bem.plaqueta,
      nome: p.bem.nome,
    },
    localizacaoOrigem: {
      codigo: p.localizacaoOrigem.codigo,
      nome: p.localizacaoOrigem.nome,
      unidadeCodigo: p.localizacaoOrigem.unidadeCodigo,
    },
    localizacaoDestino: {
      codigo: p.localizacaoDestino.codigo,
      nome: p.localizacaoDestino.nome,
      unidadeCodigo: p.localizacaoDestino.unidadeCodigo,
    },
    solicitante: {
      nome: p.solicitante.nome,
    },
  }));

  return (
    <div className="min-h-screen bg-neutral-50 pb-16">
      <Navbar user={user} totalPendencias={pendencias.length} />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-neutral-900 tracking-tight">
              Minhas Pendências
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary-50 text-primary-700 border border-primary-200">
              {pendencias.length}
            </span>
          </div>
          <p className="text-xs text-neutral-500 mt-1">
            {getDescricaoFila(user.perfil)}
          </p>
        </div>

        <PendenciasList user={user} transferencias={pendenciasFormatadas} />
      </main>
    </div>
  );
}

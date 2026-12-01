import { CheckCircle2, Clock, XCircle } from 'lucide-react';
import { TransferenciaStatusBadge } from '@/components/StatusBadge';

interface Props {
  status: string;
}

export default function TransferenciaStepper({ status }: Props) {
  const isReprovada = status === 'REPROVADA';
  const isCancelada = status === 'CANCELADA';

  const etapas = [
    {
      id: 1,
      titulo: '1. Solicitação',
      responsavel: 'Solicitante',
      isCompleted: status !== 'RASCUNHO',
      isCurrent: status === 'RASCUNHO',
    },
    {
      id: 2,
      titulo: '2. Validação DFAS',
      responsavel: 'Patrimônio',
      isCompleted: !['RASCUNHO', 'AGUARDANDO_PATRIMONIO'].includes(status),
      isCurrent: status === 'AGUARDANDO_PATRIMONIO',
    },
    {
      id: 3,
      titulo: '3. Liberação Origem',
      responsavel: 'Gestor Origem',
      isCompleted: ![
        'RASCUNHO',
        'AGUARDANDO_PATRIMONIO',
        'AGUARDANDO_ORIGEM',
      ].includes(status),
      isCurrent: status === 'AGUARDANDO_ORIGEM',
    },
    {
      id: 4,
      titulo: '4. Aceite Destino',
      responsavel: 'Gestor Destino',
      isCompleted: ![
        'RASCUNHO',
        'AGUARDANDO_PATRIMONIO',
        'AGUARDANDO_ORIGEM',
        'AGUARDANDO_DESTINO',
      ].includes(status),
      isCurrent: status === 'AGUARDANDO_DESTINO',
    },
    {
      id: 5,
      titulo: '5. Transporte DFAL',
      responsavel: 'Logística',
      isCompleted: status === 'CONCLUIDA',
      isCurrent: ['AGUARDANDO_LOGISTICA', 'EM_TRANSITO'].includes(status),
    },
  ];

  return (
    <div className="bg-white p-6 rounded-2xl border border-neutral-200 space-y-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold uppercase tracking-wider text-neutral-700">
          Fluxo da Transferência
        </span>
        <TransferenciaStatusBadge status={status} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
        {etapas.map((etapa) => {
          let estiloFundo = 'bg-neutral-50 border-neutral-200 text-neutral-500';
          let icone = <span className="text-xs font-bold">{etapa.id}</span>;

          if (etapa.isCompleted && !isReprovada && !isCancelada) {
            estiloFundo = 'bg-emerald-50 border-emerald-200 text-emerald-900';
            icone = <CheckCircle2 className="w-4 h-4 text-emerald-600" />;
          } else if (etapa.isCurrent && !isReprovada && !isCancelada) {
            estiloFundo = 'bg-primary-50 border-primary-300 text-neutral-900';
            icone = <Clock className="w-4 h-4 text-primary-600" />;
          } else if ((isReprovada || isCancelada) && etapa.isCurrent) {
            estiloFundo = 'bg-red-50 border-red-200 text-red-900';
            icone = <XCircle className="w-4 h-4 text-red-600" />;
          }

          return (
            <div
              key={etapa.id}
              className={`p-3 rounded-xl border flex flex-col justify-between ${estiloFundo}`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-semibold">{etapa.titulo}</span>
                {icone}
              </div>
              <span className="text-[11px] opacity-80">{etapa.responsavel}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

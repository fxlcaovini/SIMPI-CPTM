interface BadgeConfig {
  label: string;
  classes: string;
}

const TRANSFERENCIA_STATUS: Record<string, BadgeConfig> = {
  RASCUNHO: { label: 'Rascunho', classes: 'bg-neutral-100 text-neutral-700 border-neutral-300' },
  AGUARDANDO_PATRIMONIO: { label: 'Aguardando Patrimônio', classes: 'bg-amber-50 text-amber-800 border-amber-200' },
  AGUARDANDO_ORIGEM: { label: 'Aguardando Origem', classes: 'bg-amber-50 text-amber-800 border-amber-200' },
  AGUARDANDO_DESTINO: { label: 'Aguardando Destino', classes: 'bg-neutral-100 text-neutral-800 border-neutral-300' },
  AGUARDANDO_LOGISTICA: { label: 'Aguardando Logística', classes: 'bg-neutral-100 text-neutral-800 border-neutral-300' },
  EM_TRANSITO: { label: 'Em Trânsito', classes: 'bg-primary-50 text-primary-700 border-primary-200' },
  CONCLUIDA: { label: 'Concluída', classes: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  REPROVADA: { label: 'Reprovada', classes: 'bg-red-50 text-red-800 border-red-200' },
  CANCELADA: { label: 'Cancelada', classes: 'bg-neutral-100 text-neutral-600 border-neutral-300' },
};

const CONTABIL_STATUS: Record<string, BadgeConfig> = {
  NORMAL: { label: 'Normal', classes: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  DEPRECIADO: { label: 'Depreciado', classes: 'bg-neutral-100 text-neutral-700 border-neutral-300' },
  BAIXADO: { label: 'Baixado', classes: 'bg-red-50 text-red-800 border-red-200' },
};

const OPERACIONAL_STATUS: Record<string, BadgeConfig> = {
  DISPONIVEL: { label: 'Disponível', classes: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  EM_TRANSFERENCIA: { label: 'Em Transferência', classes: 'bg-amber-50 text-amber-800 border-amber-200' },
};

const PERFIL_LABEL: Record<string, string> = {
  SOLICITANTE: 'Solicitante',
  PATRIMONIO: 'Patrimônio',
  ORIGEM: 'Origem',
  DESTINO: 'Destino',
  LOGISTICA: 'Logística',
};

export function TransferenciaStatusBadge({ status }: { status: string }) {
  const cfg = TRANSFERENCIA_STATUS[status] || {
    label: status,
    classes: 'bg-neutral-100 text-neutral-700 border-neutral-300',
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${cfg.classes}`}>
      {cfg.label}
    </span>
  );
}

export function ContabilStatusBadge({ status }: { status: string }) {
  const cfg = CONTABIL_STATUS[status] || {
    label: status,
    classes: 'bg-neutral-100 text-neutral-700 border-neutral-300',
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${cfg.classes}`}>
      {cfg.label}
    </span>
  );
}

export function OperacionalStatusBadge({ status }: { status: string }) {
  const cfg = OPERACIONAL_STATUS[status] || {
    label: status,
    classes: 'bg-neutral-100 text-neutral-700 border-neutral-300',
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${cfg.classes}`}>
      {cfg.label}
    </span>
  );
}

export function PerfilBadge({ perfil }: { perfil: string }) {
  return (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-neutral-100 text-neutral-700 border border-neutral-200">
      {PERFIL_LABEL[perfil] || perfil}
    </span>
  );
}

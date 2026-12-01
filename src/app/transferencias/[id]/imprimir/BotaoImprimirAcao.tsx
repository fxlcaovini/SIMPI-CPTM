'use client';

import { Printer } from 'lucide-react';

export default function BotaoImprimirAcao() {
  return (
    <button
      onClick={() => window.print()}
      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-primary-600 hover:bg-primary-700 text-white font-semibold text-xs transition cursor-pointer"
    >
      <Printer className="w-4 h-4" />
      <span>Imprimir / Salvar PDF (A4)</span>
    </button>
  );
}

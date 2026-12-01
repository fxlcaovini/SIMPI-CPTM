'use client';

import { Printer } from 'lucide-react';
import Link from 'next/link';

interface Props {
  transferenciaId: string;
}

export default function BotaoImprimirGuia({ transferenciaId }: Props) {
  return (
    <Link
      href={`/transferencias/${transferenciaId}/imprimir`}
      target="_blank"
      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-50 hover:border-primary-400 text-neutral-700 hover:text-primary-600 text-xs font-semibold transition"
      title="Abrir Guia Oficial de Movimentação em formato de impressão A4"
    >
      <Printer className="w-3.5 h-3.5 text-primary-600" />
      <span>Imprimir Guia (GTM)</span>
    </Link>
  );
}

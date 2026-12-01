import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SIMPI - CPTM | Movimentação Patrimonial e Inventário",
  description: "Sistema Integrado de Movimentação Patrimonial e Inventário da CPTM",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body className="antialiased font-sans text-neutral-800 bg-neutral-50 min-h-screen">
        {children}
      </body>
    </html>
  );
}

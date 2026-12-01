'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, AlertCircle, KeyRound, Mail, MapPin } from 'lucide-react';

interface QuickUser {
  nome: string;
  perfil: string;
  email: string;
  localizacao: string;
}

const QUICK_USERS: QuickUser[] = [
  {
    nome: 'Carlos (Solicitante)',
    perfil: 'SOLICITANTE',
    email: 'solicitante@simpi.gov.br',
    localizacao: '131.001 • Edifício Cidade IV - 3º Andar',
  },
  {
    nome: 'Ana (Patrimônio / DFAS)',
    perfil: 'PATRIMONIO',
    email: 'patrimonio@simpi.gov.br',
    localizacao: '062.014 • Escrit. Patrimônio - Lapa',
  },
  {
    nome: 'Roberto (Gestor Origem)',
    perfil: 'ORIGEM',
    email: 'origem@simpi.gov.br',
    localizacao: '131 • Edifício Cidade IV',
  },
  {
    nome: 'Mariana (Gestora Destino)',
    perfil: 'DESTINO',
    email: 'destino@simpi.gov.br',
    localizacao: '015 • Estação Luz',
  },
  {
    nome: 'Felipe (Logística / DFAL)',
    perfil: 'LOGISTICA',
    email: 'logistica@simpi.gov.br',
    localizacao: '062.089 • Centro de Distribuição - Lapa',
  },
];

export default function LoginPage() {
  const router = useRouter();
  const [identificador, setIdentificador] = useState('solicitante@simpi.gov.br');
  const [senha, setSenha] = useState('simpi@123');
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const handleQuickSelect = (u: QuickUser) => {
    setIdentificador(u.email);
    setSenha('simpi@123');
    setErro(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErro(null);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identificador, senha }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Falha ao autenticar.');
      }

      router.push('/dashboard');
      router.refresh();
    } catch (err: any) {
      setErro(err.message || 'Erro inesperado.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-center py-12 sm:px-6 lg:px-8 bg-neutral-50">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center px-4">
        <div className="flex justify-center mb-5">
          <img
            src="/logo-cptm.png"
            alt="CPTM"
            className="h-11 w-auto object-contain"
          />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-neutral-900">
          SIMPI
        </h1>
        <p className="mt-1 text-sm text-neutral-600">
          Sistema Integrado de Movimentação Patrimonial e Inventário
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4 sm:px-0">
        <div className="bg-white py-8 px-6 rounded-2xl border border-neutral-200 sm:px-8 space-y-6">
          {erro && (
            <div className="flex items-start gap-2.5 p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{erro}</span>
            </div>
          )}

          <form className="space-y-4" onSubmit={handleSubmit}>
            <div>
              <label
                htmlFor="identificador"
                className="block text-xs font-semibold text-neutral-700 mb-1.5"
              >
                E-mail ou Matrícula
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-neutral-400">
                  <Mail className="h-4 w-4" />
                </div>
                <input
                  id="identificador"
                  name="identificador"
                  type="text"
                  required
                  value={identificador}
                  onChange={(e) => setIdentificador(e.target.value)}
                  className="block w-full pl-9 pr-3 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-600 text-sm text-neutral-900"
                  placeholder="usuario@simpi.gov.br ou MAT-1001"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="senha"
                className="block text-xs font-semibold text-neutral-700 mb-1.5"
              >
                Senha
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-neutral-400">
                  <KeyRound className="h-4 w-4" />
                </div>
                <input
                  id="senha"
                  name="senha"
                  type="password"
                  required
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  className="block w-full pl-9 pr-3 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-600 text-sm text-neutral-900"
                  placeholder="••••••••"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex justify-center items-center gap-2 py-2.5 px-4 rounded-lg text-sm font-semibold text-white bg-primary-600 hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-600 disabled:opacity-50 transition"
            >
              <span>{loading ? 'Validando...' : 'Entrar'}</span>
              {!loading && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>

          <div className="pt-5 border-t border-neutral-200 space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
              Perfis de Teste
            </h2>
            <div className="grid grid-cols-1 gap-2">
              {QUICK_USERS.map((u) => {
                const selected = identificador === u.email;
                return (
                  <button
                    key={u.perfil}
                    type="button"
                    onClick={() => handleQuickSelect(u)}
                    className={`text-left p-2.5 rounded-lg border text-xs flex items-center justify-between transition ${
                      selected
                        ? 'border-primary-500 bg-primary-50/60 text-neutral-900'
                        : 'border-neutral-200 bg-neutral-50 hover:bg-neutral-100 text-neutral-700'
                    }`}
                  >
                    <div className="min-w-0 pr-2">
                      <span className="font-semibold block truncate">{u.nome}</span>
                      <span className="text-[11px] text-neutral-500 flex items-center gap-1 truncate mt-0.5">
                        <MapPin className="w-3 h-3 shrink-0" />
                        <span className="truncate">{u.localizacao}</span>
                      </span>
                    </div>
                    <span className="text-[10px] uppercase font-semibold px-2 py-0.5 rounded-full bg-white border border-neutral-200 text-neutral-700 shrink-0">
                      {u.perfil}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="text-center text-[11px] text-neutral-400">
              Senha padrão: <code className="bg-neutral-100 px-1.5 py-0.5 rounded text-neutral-700 font-mono">simpi@123</code>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

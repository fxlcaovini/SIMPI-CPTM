'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { UserSession } from '@/types/auth';
import LogoutButton from '@/components/LogoutButton';
import { PerfilBadge } from '@/components/StatusBadge';
import { Plus } from 'lucide-react';

interface NavbarProps {
  user: UserSession;
  totalPendencias?: number;
}

export default function Navbar({ user, totalPendencias }: NavbarProps) {
  const pathname = usePathname();

  const navLinks = [
    { href: '/dashboard', label: 'Painel' },
    { href: '/bens', label: 'Bens' },
    { href: '/transferencias', label: 'Transferências' },
    { href: '/pendencias', label: 'Pendências', badge: totalPendencias },
  ];

  return (
    <header className="bg-white border-b border-neutral-200 sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center gap-8">
            <Link href="/dashboard" className="flex items-center gap-3 shrink-0">
              <img
                src="/logo-cptm.png"
                alt="CPTM"
                className="h-7 w-auto object-contain"
              />
              <div className="h-5 w-px bg-neutral-200 hidden sm:block" />
              <span className="font-bold text-base text-neutral-900 tracking-tight hidden sm:inline">
                SIMPI
              </span>
            </Link>

            <nav className="hidden md:flex items-center gap-1">
              {navLinks.map((link) => {
                const isActive =
                  pathname === link.href ||
                  (link.href !== '/dashboard' && pathname.startsWith(link.href));
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm transition ${
                      isActive
                        ? 'text-primary-600 font-semibold bg-primary-50'
                        : 'text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100'
                    }`}
                  >
                    <span>{link.label}</span>
                    {typeof link.badge === 'number' && link.badge > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full text-[11px] leading-none bg-primary-600 text-white font-semibold">
                        {link.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/transferencias/nova"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-primary-600 text-white hover:bg-primary-700 transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Nova Transferência</span>
            </Link>

            <div className="hidden lg:flex flex-col text-right pl-2 border-l border-neutral-200">
              <span className="text-xs font-semibold text-neutral-800 leading-tight">
                {user.nome.split(' ').slice(0, 2).join(' ')}
              </span>
              <span className="text-[11px] text-neutral-500">
                {user.localizacaoCodigo} • {user.unidadeNome}
              </span>
            </div>

            <PerfilBadge perfil={user.perfil} />
            <LogoutButton />
          </div>
        </div>

        <nav className="md:hidden flex items-center gap-2 py-2 border-t border-neutral-100 overflow-x-auto">
          {navLinks.map((link) => {
            const isActive =
              pathname === link.href ||
              (link.href !== '/dashboard' && pathname.startsWith(link.href));
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs whitespace-nowrap ${
                  isActive
                    ? 'bg-primary-50 text-primary-600 font-semibold'
                    : 'text-neutral-600'
                }`}
              >
                <span>{link.label}</span>
                {typeof link.badge === 'number' && link.badge > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full text-[10px] leading-none bg-primary-600 text-white font-semibold">
                    {link.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}

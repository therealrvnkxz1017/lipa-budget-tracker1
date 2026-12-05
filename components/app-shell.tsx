'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { adminNav, publicNav } from '@/lib/nav';
import { useTheme } from './theme-provider';
import {
  Menu,
  X,
  Moon,
  Sun,
  Search,
  Printer,
  PanelLeftClose,
  PanelLeftOpen,
  LogIn,
  LogOut,
  ShieldCheck,
  ExternalLink,
  Landmark,
} from 'lucide-react';
import type { SessionUser } from '@/lib/auth';

export function AppShell({ children, session }: { children: React.ReactNode; session: SessionUser | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggle } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [q, setQ] = useState('');
  const isAdmin = pathname?.startsWith('/admin') ?? false;
  const nav = isAdmin ? adminNav : publicNav;

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    const stored = localStorage.getItem('lipa-sidebar');
    if (stored === 'collapsed') setCollapsed(true);
  }, []);

  const toggleCollapse = () => {
    const next = !collapsed;
    setCollapsed(next);
    localStorage.setItem('lipa-sidebar', next ? 'collapsed' : 'expanded');
  };

  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname?.startsWith(href));

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!q.trim()) return;
    router.push(`/budget-records?q=${encodeURIComponent(q.trim())}`);
  };

  const SidebarContent = ({ mobile = false }: { mobile?: boolean }) => (
    <div className="flex h-full flex-col">
      <div className={`flex items-center gap-3 px-4 pt-5 pb-4 ${collapsed && !mobile ? 'justify-center px-2' : ''}`}>
        <Link href="/" className="flex items-center gap-3 min-w-0">
          <div className="relative grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-electric to-royal shadow-[0_10px_24px_-8px_rgba(39,139,255,0.8)]">
            <Landmark className="h-5 w-5 text-white" strokeWidth={2.2} />
            <span className="absolute inset-0 rounded-2xl ring-1 ring-inset ring-white/40" />
          </div>
          {(!collapsed || mobile) && (
            <div className="min-w-0">
              <p className="truncate text-[13px] font-extrabold leading-tight tracking-tight">LIPA BUDGET</p>
              <p className="truncate text-[10px] font-semibold uppercase tracking-[0.18em] text-faint">Tracker</p>
            </div>
          )}
        </Link>
        {mobile && (
          <button onClick={() => setMobileOpen(false)} className="ml-auto grid h-9 w-9 place-items-center rounded-full hover:bg-black/5 dark:hover:bg-white/10">
            <X className="h-4.5 w-4.5" />
          </button>
        )}
      </div>

      <div className={`mx-3 mb-3 rounded-2xl px-3 py-2 text-[10px] font-bold uppercase tracking-[0.16em] ${collapsed && !mobile ? 'text-center' : ''} ${
        isAdmin ? 'bg-violet-500/10 text-violet-600 dark:text-violet-300' : 'bg-electric/10 text-royal dark:text-sky'
      }`}>
        {collapsed && !mobile ? (isAdmin ? 'ADM' : 'PUB') : isAdmin ? 'Administrator' : 'Public Portal'}
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-4">
        {nav.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              title={collapsed && !mobile ? item.label : undefined}
              className={`nav-item ${active ? 'active' : ''} ${collapsed && !mobile ? 'justify-center px-0' : ''}`}
            >
              <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={active ? 2.3 : 1.9} />
              {(!collapsed || mobile) && <span className="truncate">{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-white/20 p-3 dark:border-white/10">
        {isAdmin ? (
          <Link href="/" className={`nav-item ${collapsed && !mobile ? 'justify-center px-0' : ''}`}>
            <ExternalLink className="h-[18px] w-[18px] shrink-0" />
            {(!collapsed || mobile) && <span>View Public Site</span>}
          </Link>
        ) : (
          <Link href={session ? '/admin' : '/admin/login'} className={`nav-item ${collapsed && !mobile ? 'justify-center px-0' : ''}`}>
            <ShieldCheck className="h-[18px] w-[18px] shrink-0" />
            {(!collapsed || mobile) && <span>{session ? 'Admin Panel' : 'Admin Login'}</span>}
          </Link>
        )}
        {session && (
          <form action="/api/auth/logout" method="post">
            <button className={`nav-item w-full ${collapsed && !mobile ? 'justify-center px-0' : ''}`} type="submit">
              <LogOut className="h-[18px] w-[18px] shrink-0" />
              {(!collapsed || mobile) && <span>Sign Out</span>}
            </button>
          </form>
        )}
        {!collapsed || mobile ? (
          <p className="mt-3 px-2 text-[10px] leading-relaxed text-faint">
            Official records maintained by the City Budget Office
          </p>
        ) : null}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen">
      <aside
        className={`sidebar-glass no-print sticky top-3 z-40 my-3 ml-3 hidden h-[calc(100vh-1.5rem)] shrink-0 rounded-[1.75rem] transition-all duration-300 lg:block ${
          collapsed ? 'w-[86px]' : 'w-[264px]'
        }`}
      >
        <SidebarContent />
        <button
          onClick={toggleCollapse}
          className="absolute -right-3 top-20 grid h-7 w-7 place-items-center rounded-full border border-white/60 bg-white/80 text-royal shadow-md backdrop-blur dark:border-white/20 dark:bg-midnight/90 dark:text-sky"
          aria-label="Toggle sidebar"
        >
          {collapsed ? <PanelLeftOpen className="h-3.5 w-3.5" /> : <PanelLeftClose className="h-3.5 w-3.5" />}
        </button>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-navy/30 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <div className="sidebar-glass absolute left-2 top-2 bottom-2 w-[280px] rounded-[1.75rem]">
            <SidebarContent mobile />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 px-3 pt-3 sm:px-5">
          <div className="glass flex items-center gap-2 rounded-[1.25rem] px-3 py-2.5 sm:gap-3 sm:px-4">
            <button
              onClick={() => setMobileOpen(true)}
              className="grid h-9 w-9 place-items-center rounded-full hover:bg-black/5 dark:hover:bg-white/10 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <form onSubmit={submitSearch} className="relative hidden flex-1 max-w-md sm:block">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search records, departments, projects…"
                className="field !rounded-full !py-2.5 !pl-10 text-[13px]"
              />
            </form>

            <div className="ml-auto flex items-center gap-1.5">
              <button
                onClick={() => window.print()}
                className="grid h-9 w-9 place-items-center rounded-full hover:bg-black/5 dark:hover:bg-white/10"
                aria-label="Print"
                title="Print this page"
              >
                <Printer className="h-4.5 w-4.5" />
              </button>
              <button
                onClick={toggle}
                className="grid h-9 w-9 place-items-center rounded-full hover:bg-black/5 dark:hover:bg-white/10"
                aria-label="Toggle theme"
                title="Toggle light / dark"
              >
                {theme === 'dark' ? <Sun className="h-4.5 w-4.5" /> : <Moon className="h-4.5 w-4.5" />}
              </button>
              {session ? (
                <Link href="/admin" className="btn btn-glass !px-3 !py-2 text-xs">
                  <ShieldCheck className="h-4 w-4" />
                  <span className="hidden sm:inline">Admin</span>
                </Link>
              ) : (
                <Link href="/admin/login" className="btn btn-primary !px-4 !py-2 text-xs">
                  <LogIn className="h-4 w-4" />
                  <span className="hidden sm:inline">Admin Login</span>
                </Link>
              )}
            </div>
          </div>
        </header>

        <main className="min-w-0 flex-1 px-3 py-4 sm:px-5 sm:py-5">{children}</main>

        <footer className="no-print px-5 pb-6 pt-2">
          <div className="glass rounded-2xl px-5 py-4 text-center text-[11px] text-faint">
            <p className="font-semibold text-soft">LIPA BUDGET TRACKER — Where Does the Money Go?</p>
            <p className="mt-1">
              Public transparency platform for Lipa City, Batangas. Figures reflect records entered by authorized
              administrators. Always confirm official figures with the issuing office.
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}

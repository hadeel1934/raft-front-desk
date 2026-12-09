import type { ReactNode } from 'react';
import {
  Home,
  Search,
  BarChart3,
  FilePlus2,
  LogOut,
  HeartPulse,
  ShieldCheck,
  CalendarClock,
  UserCog,
} from 'lucide-react';
import { useAuth } from '@/lib/auth';
import type { Route } from '@/lib/router';

const NAV: { route: Route; label: string; icon: typeof Home }[] = [
  { route: 'home', label: 'Home', icon: Home },
  { route: 'lookup', label: 'Client Lookup', icon: Search },
  { route: 'dashboard', label: 'Dashboard', icon: BarChart3 },
  { route: 'record', label: 'Add / Edit Records', icon: FilePlus2 },
];

const ROLE_BADGE = {
  raft_admin: { icon: ShieldCheck, classes: 'bg-teal-50 text-teal-700 ring-teal-200' },
  raft_scheduler: { icon: CalendarClock, classes: 'bg-sky-50 text-sky-700 ring-sky-200' },
  raft_counselor: { icon: UserCog, classes: 'bg-amber-50 text-amber-700 ring-amber-200' },
} as const;

function RoleBadge() {
  const { caps } = useAuth();
  if (!caps.role) return null;
  const cfg = ROLE_BADGE[caps.role];
  const Icon = cfg.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ring-1 ${cfg.classes}`}
    >
      <Icon className="h-3.5 w-3.5" />
      {caps.label}
    </span>
  );
}

export default function Layout({
  route,
  navigate,
  title,
  subtitle,
  children,
}: {
  route: Route;
  navigate: (r: Route) => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  const { user, caps, signOut } = useAuth();

  return (
    <div className="min-h-screen bg-stone-100 text-stone-900">
      <header className="sticky top-0 z-20 border-b border-stone-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <button
            onClick={() => navigate('home')}
            className="flex items-center gap-2.5 text-left"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-700 text-white">
              <HeartPulse className="h-5 w-5" />
            </span>
            <span>
              <span className="block text-sm font-bold leading-tight text-stone-900">RAFT</span>
              <span className="block text-[11px] leading-tight text-stone-500">
                Richmond Area Family Therapy
              </span>
            </span>
          </button>

          <nav className="hidden items-center gap-1 md:flex">
            {NAV.map(({ route: r, label, icon: Icon }) => (
              <button
                key={r}
                onClick={() => navigate(r)}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  route === r
                    ? 'bg-teal-50 text-teal-800'
                    : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-xs font-medium text-stone-700">{user?.email}</p>
              <RoleBadge />
            </div>
            <button
              onClick={() => void signOut()}
              title="Sign out"
              className="flex items-center gap-1.5 rounded-lg border border-stone-300 px-3 py-2 text-sm font-medium text-stone-700 transition-colors hover:bg-stone-100"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>

        <nav className="flex gap-1 overflow-x-auto border-t border-stone-100 px-4 py-2 md:hidden">
          {NAV.map(({ route: r, label, icon: Icon }) => (
            <button
              key={r}
              onClick={() => navigate(r)}
              className={`flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
                route === r ? 'bg-teal-50 text-teal-800' : 'text-stone-600'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-stone-500">{subtitle}</p>}
        </div>
        {children}
      </main>

      <footer className="mx-auto max-w-6xl px-4 pb-8 pt-4 text-xs text-stone-400">
        RAFT front desk · Signed in as {caps.label}
      </footer>
    </div>
  );
}

import { Link2, Search, BarChart3, FilePlus2, ShieldCheck } from 'lucide-react';
import Layout from '@/components/Layout';
import { useAuth } from '@/lib/auth';
import type { Route } from '@/lib/router';

const CARDS: {
  route: Route;
  title: string;
  desc: string;
  icon: typeof Search;
}[] = [
  {
    route: 'lookup',
    title: 'Client Lookup',
    desc: 'Search clients and view contact details, appointments, families and family roles.',
    icon: Search,
  },
  {
    route: 'dashboard',
    title: 'Dashboard',
    desc: 'Live statistics from the RAFT database: clients, appointments by counselor, room usage.',
    icon: BarChart3,
  },
  {
    route: 'record',
    title: 'Add or Edit a Record',
    desc: 'Add clients and appointments or edit existing records, saved straight to Supabase.',
    icon: FilePlus2,
  },
];

export default function Home({ navigate }: { navigate: (r: Route) => void }) {
  const { caps, user } = useAuth();

  return (
    <Layout route="home" navigate={navigate} title={`Welcome${user?.email ? `, ${user.email}` : ''}`}>
      <div className="rounded-2xl border border-teal-100 bg-teal-50/60 p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" />
          <div>
            <p className="font-semibold text-teal-900">You are signed in as {caps.label}</p>
            <p className="mt-1 text-sm text-teal-800/80">
              {caps.isAdmin
                ? 'You have full read and edit access, including employee wages.'
                : caps.isScheduler
                  ? 'You can manage people, clients, rooms and scheduling. Wages, appointment notes and assignments are hidden.'
                  : 'You can read everything except wages, and update appointment notes, assignments and kept status.'}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {CARDS.map(({ route, title, desc, icon: Icon }) => (
          <button
            key={route}
            onClick={() => navigate(route)}
            className="group rounded-2xl border border-stone-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700 transition group-hover:bg-teal-100">
              <Icon className="h-5 w-5" />
            </span>
            <h2 className="mt-3 flex items-center gap-1.5 font-semibold text-stone-900">
              {title}
              <Link2 className="h-3.5 w-3.5 text-stone-300 transition group-hover:text-teal-600" />
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-stone-500">{desc}</p>
          </button>
        ))}
      </div>
    </Layout>
  );
}

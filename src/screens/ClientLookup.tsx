import { useCallback, useEffect, useMemo, useState } from 'react';
import { Search, Loader2, AlertCircle, UserRound, Users, CalendarDays, SearchX, RotateCcw } from 'lucide-react';
import Layout from '@/components/Layout';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import type { Route } from '@/lib/router';

interface PersonRow {
  personid: number;
  firstname: string | null;
  lastname: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  phone: string | null;
  email: string | null;
}

interface AppointmentRow {
  appointmentid: number;
  appointmenttime: string | null;
  duration: number | null;
  roomnumber: number | null;
  counselorname: string | null;
  kept: boolean | null;
}

interface FamilyRow {
  familyname: string | null;
  role: string | null;
  datejoined: string | null;
}

interface ClientDetail {
  person: PersonRow;
  foundout: string | null;
  remindermethod: string | null;
  appointments: AppointmentRow[];
  families: FamilyRow[];
}

function fmtDateTime(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function ClientLookup({ navigate }: { navigate: (r: Route) => void }) {
  const { caps } = useAuth();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PersonRow[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<ClientDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const search = useCallback(async () => {
    setSearching(true);
    setError(null);
    setDetail(null);
    let q = supabase
      .schema('raft')
      .from('person')
      .select(
        'personid, firstname, lastname, address, city, state, zip, phone, email, client!inner(clientid)'
      )
      .order('lastname', { ascending: true })
      .limit(25);
    const term = query.trim();
    if (term) {
      const like = `%${term.replace(/[%,()]/g, '')}%`;
      q = q.or(`firstname.ilike.${like},lastname.ilike.${like},email.ilike.${like}`);
    }
    const { data, error: err } = await q;
    if (err) {
      setError(err.message);
      setResults(null);
    } else {
      setResults(data ?? []);
    }
    setSearching(false);
  }, [query]);

  // Show an initial roster rather than an empty screen
  useEffect(() => {
    void search();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function clearSearch() {
    setQuery('');
    void (async () => {
      setSearching(true);
      setError(null);
      setDetail(null);
      const { data, error: err } = await supabase
        .schema('raft')
        .from('person')
        .select(
          'personid, firstname, lastname, address, city, state, zip, phone, email, client!inner(clientid)'
        )
        .order('lastname', { ascending: true })
        .limit(25);
      if (err) {
        setError(err.message);
        setResults(null);
      } else {
        setResults(data ?? []);
      }
      setSearching(false);
    })();
  }

  async function openDetail(person: PersonRow) {
    setDetailLoading(true);
    setDetailError(null);
    setDetail(null);

    const [personRes, clientRes, apptRes, famRes] = await Promise.all([
      supabase
        .schema('raft')
        .from('person')
        .select('personid, firstname, lastname, address, city, state, zip, phone, email')
        .eq('personid', person.personid)
        .maybeSingle(),
      supabase
        .schema('raft')
        .from('client')
        .select('clientid, foundout, remindermethod')
        .eq('clientid', person.personid)
        .maybeSingle(),
      supabase
        .schema('raft')
        .from('scheduledfor')
        .select(
          `appointmentid, kept,
           appointment!inner(appointmentid, appointmenttime, duration, roomnumber, notes,
             counselor!inner(counselorid),
             employee!inner(employeeid)
           )`
        )
        .eq('clientid', person.personid)
        .order('appointmentid', { ascending: false })
        .limit(50),
      supabase
        .schema('raft')
        .from('member_in_family')
        .select(
          `memberid, datejoined,
           family!inner(familyid, familyname),
           member_role(roleid, role(roleid, rolename))`
        )
        .eq('memberid', person.personid),
    ]);

    if (personRes.error || clientRes.error || apptRes.error || famRes.error) {
      setDetailError(personRes.error?.message ?? clientRes.error?.message ?? apptRes.error?.message ?? famRes.error?.message ?? 'Unknown error');
      setDetailLoading(false);
      return;
    }

    const p = personRes.data;
    if (!p) {
      setDetailError('Client not found.');
      setDetailLoading(false);
      return;
    }

    // counselor name lookup
    const counselorIds = Array.from(
      new Set(
        (apptRes.data ?? [])
          .map(
            (row) =>
              (row as unknown as { appointment?: { counselor?: { counselorid?: number } } })
                .appointment?.counselor?.counselorid
          )
          .filter((id): id is number => typeof id === 'number')
      )
    );
    let counselorNames = new Map<number, string>();
    if (counselorIds.length > 0) {
      const { data: people, error: perr } = await supabase
        .schema('raft')
        .from('person')
        .select('personid, firstname, lastname')
        .in('personid', counselorIds);
      if (!perr && people) {
        counselorNames = new Map(
          people.map((row) => [row.personid, `${row.firstname ?? ''} ${row.lastname ?? ''}`.trim()])
        );
      }
    }

    const clientRow = clientRes.data;

    type ApptRaw = {
      appointmentid: number;
      kept: boolean | null;
      appointment: {
        appointmentid: number;
        appointmenttime: string | null;
        duration: number | null;
        roomnumber: number | null;
        notes: string | null;
        counselor: { counselorid: number } | null;
        employee: { employeeid: number } | null;
      } | null;
    };

    const appointments: AppointmentRow[] = (apptRes.data ?? []).map((raw) => {
      const row = raw as unknown as ApptRaw;
      const a = row.appointment;
      const cid = a?.counselor?.counselorid;
      return {
        appointmentid: row.appointmentid,
        appointmenttime: a?.appointmenttime ?? null,
        duration: a?.duration ?? null,
        roomnumber: a?.roomnumber ?? null,
        counselorname: cid ? counselorNames.get(cid) ?? null : null,
        kept: row.kept ?? null,
      };
    });

    type FamRaw = {
      memberid: number;
      datejoined: string | null;
      family: { familyid: number; familyname: string | null } | null;
      member_role: { role: { rolename: string | null } | null }[] | null;
    };

    const families: FamilyRow[] = (famRes.data ?? []).map((raw) => {
      const row = raw as unknown as FamRaw;
      return {
        familyname: row.family?.familyname ?? null,
        role: row.member_role?.[0]?.role?.rolename ?? null,
        datejoined: row.datejoined ?? null,
      };
    });

    setDetail({
      person: {
        personid: p.personid,
        firstname: p.firstname,
        lastname: p.lastname,
        address: p.address,
        city: p.city,
        state: p.state,
        zip: p.zip,
        phone: p.phone,
        email: p.email,
      },
      foundout: clientRow?.foundout ?? null,
      remindermethod: clientRow?.remindermethod ?? null,
      appointments,
      families,
    });
    setDetailLoading(false);
  }

  const summary = useMemo(() => {
    if (!detail) return null;
    const now = Date.now();
    const past = detail.appointments.filter(
      (a) => a.appointmenttime && new Date(a.appointmenttime).getTime() < now
    ).length;
    return { total: detail.appointments.length, past };
  }, [detail]);

  return (
    <Layout
      route="lookup"
      navigate={navigate}
      title="Client Lookup"
      subtitle="Search clients, then view contacts, appointments, families and family roles."
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void search();
        }}
        className="flex gap-2"
      >
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by first name, last name or email…"
            className="w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
          />
        </div>
        <button
          type="submit"
          disabled={searching}
          className="flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-60"
        >
          {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
          Search
        </button>
      </form>

      {error && (
        <div className="mt-4 flex items-start gap-2 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 ring-1 ring-red-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {results && results.length === 0 && !error && (
        <div className="mt-6 flex flex-col items-center rounded-2xl border border-dashed border-stone-300 bg-white px-6 py-10 text-center">
          <SearchX className="h-8 w-8 text-stone-300" />
          <p className="mt-3 font-semibold text-stone-700">No clients found</p>
          <p className="mt-1 text-sm text-stone-500">
            No clients match "{query.trim()}". Check the spelling or try a different name or email.
          </p>
          <button
            onClick={clearSearch}
            className="mt-4 flex items-center gap-2 rounded-lg border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700 transition hover:bg-stone-100"
          >
            <RotateCcw className="h-4 w-4" />
            Clear search &amp; show all clients
          </button>
        </div>
      )}

      {results && results.length > 0 && (
        <div className="mt-6 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-stone-200 bg-stone-50 text-left text-xs uppercase tracking-wide text-stone-500">
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Phone</th>
                <th className="hidden px-4 py-3 font-medium sm:table-cell">Email</th>
                <th className="px-4 py-3 font-medium"></th>
              </tr>
            </thead>
            <tbody>
              {results.map((r) => (
                <tr
                  key={r.personid}
                  className={`border-b border-stone-100 last:border-0 transition-colors ${
                    detail?.person.personid === r.personid ? 'bg-teal-50/60' : 'hover:bg-stone-50'
                  }`}
                >
                  <td className="px-4 py-3 font-medium text-stone-900">
                    {r.firstname} {r.lastname}
                  </td>
                  <td className="px-4 py-3 text-stone-600">{r.phone || '—'}</td>
                  <td className="hidden px-4 py-3 text-stone-600 sm:table-cell">{r.email || '—'}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => void openDetail(r)}
                      className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-medium text-stone-700 transition hover:bg-stone-100"
                    >
                      View details
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {detailLoading && (
        <div className="mt-8 flex items-center justify-center gap-2 text-sm text-stone-500">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading client details…
        </div>
      )}

      {detailError && (
        <div className="mt-6 flex items-start gap-2 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 ring-1 ring-red-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{detailError}</span>
        </div>
      )}

      {detail && !detailLoading && (
        <div className="mt-8 space-y-6">
          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-teal-50 text-teal-700">
                <UserRound className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-lg font-bold text-stone-900">
                  {detail.person.firstname} {detail.person.lastname}
                </h2>
                <p className="text-xs text-stone-400">Client #{detail.person.personid}</p>
              </div>
            </div>
            <dl className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
              <div className="flex gap-2"><dt className="w-28 shrink-0 text-stone-500">Address</dt><dd>{detail.person.address || '—'}</dd></div>
              <div className="flex gap-2"><dt className="w-28 shrink-0 text-stone-500">City / State / ZIP</dt><dd>{[detail.person.city, detail.person.state, detail.person.zip].filter(Boolean).join(' ') || '—'}</dd></div>
              <div className="flex gap-2"><dt className="w-28 shrink-0 text-stone-500">Phone</dt><dd>{detail.person.phone || '—'}</dd></div>
              <div className="flex gap-2"><dt className="w-28 shrink-0 text-stone-500">Email</dt><dd>{detail.person.email || '—'}</dd></div>
              <div className="flex gap-2"><dt className="w-28 shrink-0 text-stone-500">Found out via</dt><dd>{detail.foundout || '—'}</dd></div>
              <div className="flex gap-2"><dt className="w-28 shrink-0 text-stone-500">Reminder method</dt><dd>{detail.remindermethod || '—'}</dd></div>
            </dl>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <h3 className="flex items-center gap-2 font-semibold text-stone-900">
              <CalendarDays className="h-4 w-4 text-teal-700" />
              Appointments
              {summary && (
                <span className="text-xs font-normal text-stone-400">
                  {summary.total} shown · {summary.past} in the past
                </span>
              )}
            </h3>
            {detail.appointments.length === 0 ? (
              <p className="mt-3 text-sm text-stone-500">No appointments on record.</p>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-stone-200 text-left text-xs uppercase tracking-wide text-stone-500">
                      <th className="py-2 pr-4 font-medium">When</th>
                      <th className="py-2 pr-4 font-medium">Counselor</th>
                      <th className="py-2 pr-4 font-medium">Room</th>
                      <th className="py-2 pr-4 font-medium">Duration</th>
                      <th className="py-2 font-medium">Kept</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.appointments.map((a) => (
                      <tr key={a.appointmentid} className="border-b border-stone-100 last:border-0">
                        <td className="py-2 pr-4 text-stone-800">{fmtDateTime(a.appointmenttime)}</td>
                        <td className="py-2 pr-4 text-stone-600">{a.counselorname || '—'}</td>
                        <td className="py-2 pr-4 text-stone-600">{a.roomnumber ?? '—'}</td>
                        <td className="py-2 pr-4 text-stone-600">{a.duration ? `${a.duration} min` : '—'}</td>
                        <td className="py-2">
                          {a.kept === null ? '—' : a.kept ? 'Yes' : 'No'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <h3 className="flex items-center gap-2 font-semibold text-stone-900">
              <Users className="h-4 w-4 text-teal-700" />
              Families &amp; Roles
            </h3>
            {detail.families.length === 0 ? (
              <p className="mt-3 text-sm text-stone-500">Not listed in any family.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {detail.families.map((f, i) => (
                  <li
                    key={i}
                    className="flex flex-wrap items-center gap-2 rounded-xl bg-stone-50 px-3 py-2 text-sm"
                  >
                    <span className="font-medium text-stone-900">{f.familyname || 'Unnamed family'}</span>
                    {f.role && (
                      <span className="rounded-full bg-teal-50 px-2 py-0.5 text-xs font-medium text-teal-700 ring-1 ring-teal-200">
                        {f.role}
                      </span>
                    )}
                    {f.datejoined && (
                      <span className="text-xs text-stone-400">
                        joined {new Date(f.datejoined).toLocaleDateString('en-US')}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </Layout>
  );
}

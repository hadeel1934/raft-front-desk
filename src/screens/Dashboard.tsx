import { useEffect, useState } from 'react';
import { Loader2, AlertCircle, Users, CalendarDays, DoorOpen, UserRound } from 'lucide-react';
import Layout from '@/components/Layout';
import { supabase } from '@/lib/supabase';
import type { Route } from '@/lib/router';

interface Stat {
  totalClients: number;
  totalAppointments: number;
  totalCounselors: number;
  totalRooms: number;
}

interface CounselorStat {
  name: string;
  appointments: number;
}

interface RoomStat {
  roomnumber: number;
  roomname: string | null;
  appointments: number;
}

interface RecentAppt {
  appointmentid: number;
  appointmenttime: string | null;
  roomnumber: number | null;
  counselorname: string | null;
  clientnames: string | null;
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

export default function Dashboard({ navigate }: { navigate: (r: Route) => void }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stat, setStat] = useState<Stat | null>(null);
  const [counselors, setCounselors] = useState<CounselorStat[]>([]);
  const [rooms, setRooms] = useState<RoomStat[]>([]);
  const [recent, setRecent] = useState<RecentAppt[]>([]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);

      const [
        clientsRes,
        apptCountRes,
        counselorsRes,
        roomsRes,
        apptByCounselorRes,
        apptByRoomRes,
        recentRes,
      ] = await Promise.all([
        supabase.schema('raft').from('client').select('clientid', { count: 'exact', head: true }),
        supabase
          .schema('raft')
          .from('appointment')
          .select('appointmentid', { count: 'exact', head: true }),
        supabase
          .schema('raft')
          .from('counselor')
          .select('counselorid', { count: 'exact', head: true }),
        supabase.schema('raft').from('room').select('roomnumber', { count: 'exact', head: true }),
        supabase
          .schema('raft')
          .from('appointment')
          .select('appointmentid, counselorid'),
        supabase
          .schema('raft')
          .from('appointment')
          .select('appointmentid, roomnumber'),
        supabase
          .schema('raft')
          .from('appointment')
          .select(
            'appointmentid, appointmenttime, roomnumber, counselorid'
          )
          .order('appointmenttime', { ascending: false })
          .limit(10),
      ]);

      const firstErr =
        clientsRes.error ||
        apptCountRes.error ||
        counselorsRes.error ||
        roomsRes.error ||
        apptByCounselorRes.error ||
        apptByRoomRes.error ||
        recentRes.error;
      if (firstErr) {
        if (!cancelled) {
          setError(firstErr.message);
          setLoading(false);
        }
        return;
      }

      // Names for counselors
      const counselorIds = Array.from(
        new Set(
          [...(apptByCounselorRes.data ?? []), ...(recentRes.data ?? [])]
            .map((r) => r.counselorid)
            .filter((id): id is number => typeof id === 'number')
        )
      );
      let nameById = new Map<number, string>();
      if (counselorIds.length > 0) {
        const { data: counselorsRows, error: cErr } = await supabase
          .schema('raft')
          .from('counselor')
          .select('counselorid, person!inner(personid, firstname, lastname)')
          .in('counselorid', counselorIds);
        if (cErr) {
          if (!cancelled) {
            setError(cErr.message);
            setLoading(false);
          }
          return;
        }
        type CRow = { counselorid: number; person: { firstname: string | null; lastname: string | null } | null };
        nameById = new Map(
          ((counselorsRows ?? []) as unknown as CRow[]).map((row) => [
            row.counselorid,
            [row.person?.firstname, row.person?.lastname].filter(Boolean).join(' '),
          ])
        );
      }

      // Appointments by counselor
      const byCounselorCount = new Map<number, number>();
      for (const row of apptByCounselorRes.data ?? []) {
        byCounselorCount.set(row.counselorid, (byCounselorCount.get(row.counselorid) ?? 0) + 1);
      }
      const counselorStats: CounselorStat[] = Array.from(byCounselorCount.entries())
        .map(([id, count]) => ({ name: nameById.get(id) ?? `Counselor #${id}`, appointments: count }))
        .sort((a, b) => b.appointments - a.appointments);

      // Room usage (join with room names)
      const byRoomCount = new Map<number, number>();
      for (const row of apptByRoomRes.data ?? []) {
        if (typeof row.roomnumber === 'number') {
          byRoomCount.set(row.roomnumber, (byRoomCount.get(row.roomnumber) ?? 0) + 1);
        }
      }
      const roomNumbers = Array.from(byRoomCount.keys());
      let roomNames = new Map<number, string>();
      if (roomNumbers.length > 0) {
        const { data: roomRows, error: rErr } = await supabase
          .schema('raft')
          .from('room')
          .select('roomnumber, roomname')
          .in('roomnumber', roomNumbers);
        if (!rErr && roomRows) {
          roomNames = new Map(roomRows.map((r) => [r.roomnumber, r.roomname ?? `Room ${r.roomnumber}`]));
        }
      }
      const roomStats: RoomStat[] = Array.from(byRoomCount.entries())
        .map(([num, count]) => ({
          roomnumber: num,
          roomname: roomNames.get(num) ?? `Room ${num}`,
          appointments: count,
        }))
        .sort((a, b) => b.appointments - a.appointments);

      // Recent appointments with client names
      const recentIds = (recentRes.data ?? []).map((r) => r.appointmentid);
      let clientsByAppt = new Map<number, string[]>();
      if (recentIds.length > 0) {
        const { data: schedRows, error: sErr } = await supabase
          .schema('raft')
          .from('scheduledfor')
          .select('appointmentid, clientid, person!inner(personid, firstname, lastname)')
          .in('appointmentid', recentIds);
        if (!sErr && schedRows) {
          type SRow = { appointmentid: number; person: { firstname: string | null; lastname: string | null } | null };
          for (const row of schedRows as unknown as SRow[]) {
            const list = clientsByAppt.get(row.appointmentid) ?? [];
            const nm = [row.person?.firstname, row.person?.lastname].filter(Boolean).join(' ');
            if (nm) list.push(nm);
            clientsByAppt.set(row.appointmentid, list);
          }
        }
      }

      const recentStats: RecentAppt[] = (recentRes.data ?? []).map((r) => ({
        appointmentid: r.appointmentid,
        appointmenttime: r.appointmenttime,
        roomnumber: r.roomnumber,
        counselorname: nameById.get(r.counselorid) ?? null,
        clientnames: (clientsByAppt.get(r.appointmentid) ?? []).join(', ') || null,
      }));

      if (!cancelled) {
        setStat({
          totalClients: clientsRes.count ?? 0,
          totalAppointments: apptCountRes.count ?? 0,
          totalCounselors: counselorsRes.count ?? 0,
          totalRooms: roomsRes.count ?? 0,
        });
        setCounselors(counselorStats);
        setRooms(roomStats);
        setRecent(recentStats);
        setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const maxCounselor = Math.max(1, ...counselors.map((c) => c.appointments));
  const maxRoom = Math.max(1, ...rooms.map((r) => r.appointments));

  return (
    <Layout
      route="dashboard"
      navigate={navigate}
      title="Dashboard"
      subtitle="Live statistics from the RAFT database."
    >
      {loading && (
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-stone-500">
          <Loader2 className="h-5 w-5 animate-spin" /> Loading statistics…
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 ring-1 ring-red-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {!loading && !error && stat && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'Total Clients', value: stat.totalClients, icon: Users },
              { label: 'Total Appointments', value: stat.totalAppointments, icon: CalendarDays },
              { label: 'Counselors', value: stat.totalCounselors, icon: UserRound },
              { label: 'Rooms', value: stat.totalRooms, icon: DoorOpen },
            ].map(({ label, value, icon: Icon }) => (
              <div
                key={label}
                className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium uppercase tracking-wide text-stone-500">
                    {label}
                  </span>
                  <Icon className="h-4 w-4 text-teal-600" />
                </div>
                <p className="mt-2 text-3xl font-bold text-stone-900">{value}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <h3 className="font-semibold text-stone-900">Appointments by Counselor</h3>
              {counselors.length === 0 ? (
                <p className="mt-3 text-sm text-stone-500">No appointments on record.</p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {counselors.map((c) => (
                    <li key={c.name}>
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium text-stone-700">{c.name}</span>
                        <span className="text-stone-500">{c.appointments}</span>
                      </div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-stone-100">
                        <div
                          className="h-full rounded-full bg-teal-600 transition-all"
                          style={{ width: `${(c.appointments / maxCounselor) * 100}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <h3 className="font-semibold text-stone-900">Room Usage</h3>
              {rooms.length === 0 ? (
                <p className="mt-3 text-sm text-stone-500">No room bookings on record.</p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {rooms.map((r) => (
                    <li key={r.roomnumber}>
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium text-stone-700">
                          {r.roomname ?? `Room ${r.roomnumber}`}
                        </span>
                        <span className="text-stone-500">{r.appointments}</span>
                      </div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-stone-100">
                        <div
                          className="h-full rounded-full bg-sky-600 transition-all"
                          style={{ width: `${(r.appointments / maxRoom) * 100}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <h3 className="font-semibold text-stone-900">Most Recent Appointments</h3>
            {recent.length === 0 ? (
              <p className="mt-3 text-sm text-stone-500">No appointments on record.</p>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-stone-200 text-left text-xs uppercase tracking-wide text-stone-500">
                      <th className="py-2 pr-4 font-medium">When</th>
                      <th className="py-2 pr-4 font-medium">Counselor</th>
                      <th className="py-2 pr-4 font-medium">Clients</th>
                      <th className="py-2 font-medium">Room</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recent.map((a) => (
                      <tr key={a.appointmentid} className="border-b border-stone-100 last:border-0">
                        <td className="py-2 pr-4 text-stone-800">{fmtDateTime(a.appointmenttime)}</td>
                        <td className="py-2 pr-4 text-stone-600">{a.counselorname || '—'}</td>
                        <td className="py-2 pr-4 text-stone-600">{a.clientnames || '—'}</td>
                        <td className="py-2 text-stone-600">{a.roomnumber ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </Layout>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { Loader2, AlertCircle, CheckCircle2, Plus, Save } from 'lucide-react';
import Layout from '@/components/Layout';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import type { Route } from '@/lib/router';

type RecordType = 'client' | 'appointment' | 'person';

interface ClientOption {
  clientid: number;
  label: string;
}
interface CounselorOption {
  counselorid: number;
  label: string;
}
interface EmployeeOption {
  employeeid: number;
  label: string;
}
interface RoomOption {
  roomnumber: number;
  roomname: string | null;
}
interface AppointmentOption {
  appointmentid: number;
  label: string;
}

const inputCls =
  'mt-1.5 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100 disabled:bg-stone-50 disabled:text-stone-400';
const labelCls = 'block text-sm font-medium text-stone-700';

export default function RecordEditor({ navigate }: { navigate: (r: Route) => void }) {
  const { caps } = useAuth();
  const [recordType, setRecordType] = useState<RecordType>('client');
  const [mode, setMode] = useState<'add' | 'edit'>('add');

  const [clients, setClients] = useState<ClientOption[]>([]);
  const [counselors, setCounselors] = useState<CounselorOption[]>([]);
  const [employees, setEmployees] = useState<EmployeeOption[]>([]);
  const [rooms, setRooms] = useState<RoomOption[]>([]);
  const [appointments, setAppointments] = useState<AppointmentOption[]>([]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  // client form
  const [editClientId, setEditClientId] = useState<string>('');
  const [cFirstName, setCFirstName] = useState('');
  const [cLastName, setCLastName] = useState('');
  const [cAddress, setCAddress] = useState('');
  const [cCity, setCCity] = useState('');
  const [cState, setCState] = useState('');
  const [cZip, setCZip] = useState('');
  const [cPhone, setCPhone] = useState('');
  const [cEmail, setCEmail] = useState('');
  const [cFoundOut, setCFoundOut] = useState('');
  const [cReminder, setCReminder] = useState('');
  const [cReferredBy, setCReferredBy] = useState('');

  // appointment form
  const [editApptId, setEditApptId] = useState<string>('');
  const [aTime, setATime] = useState('');
  const [aDuration, setADuration] = useState('50');
  const [aCounselor, setACounselor] = useState('');
  const [aEmployee, setAEmployee] = useState('');
  const [aRoom, setARoom] = useState('');
  const [aNotes, setANotes] = useState('');
  const [aClientId, setAClientId] = useState('');
  const [aAssignment, setAAssignment] = useState('');
  const [aKept, setAKept] = useState('false');

  const canSeeNotes = caps.canSeeAppointmentNotes;
  const canSeeAssignment = caps.canSeeAssignment;
  const canSchedule = caps.canSchedule;
  const canEditAll = caps.canEditAll;

  const loadOptions = useCallback(async () => {
    setLoading(true);
    setLoadError(null);

    const [clientsRes, clientPeopleRes, counselorsRes, employeesRes, roomsRes, apptRes, apptClientsRes] =
      await Promise.all([
        supabase.schema('raft').from('client').select('clientid'),
        supabase.schema('raft').from('person').select('personid, firstname, lastname'),
        supabase
          .schema('raft')
          .from('counselor')
          .select('counselorid, person!inner(personid, firstname, lastname)'),
        supabase
          .schema('raft')
          .from('employee')
          .select('employeeid, person!inner(personid, firstname, lastname)'),
        supabase.schema('raft').from('room').select('roomnumber, roomname'),
        supabase
          .schema('raft')
          .from('appointment')
          .select('appointmentid, appointmenttime')
          .order('appointmenttime', { ascending: false })
          .limit(100),
        supabase.schema('raft').from('scheduledfor').select('appointmentid, clientid'),
      ]);

    const err =
      clientsRes.error ||
      clientPeopleRes.error ||
      counselorsRes.error ||
      employeesRes.error ||
      roomsRes.error ||
      apptRes.error ||
      apptClientsRes.error;
    if (err) {
      setLoadError(err.message);
      setLoading(false);
      return;
    }

    type PRow = { personid: number; firstname: string | null; lastname: string | null };
    const people = new Map(
      (clientPeopleRes.data ?? []).map((p) => [
        p.personid,
        `${p.firstname ?? ''} ${p.lastname ?? ''}`.trim(),
      ])
    );

    setClients(
      (clientsRes.data ?? [])
        .map((c) => ({ clientid: c.clientid, label: people.get(c.clientid) ?? `Client #${c.clientid}` }))
        .sort((a, b) => a.label.localeCompare(b.label))
    );

    type CRow = { counselorid: number; person: { firstname: string | null; lastname: string | null } | null };
    setCounselors(
      ((counselorsRes.data ?? []) as unknown as CRow[]).map((row) => ({
        counselorid: row.counselorid,
        label: [row.person?.firstname, row.person?.lastname].filter(Boolean).join(' ') || `Counselor #${row.counselorid}`,
      }))
    );

    type ERow = { employeeid: number; person: { firstname: string | null; lastname: string | null } | null };
    setEmployees(
      ((employeesRes.data ?? []) as unknown as ERow[]).map((row) => ({
        employeeid: row.employeeid,
        label: [row.person?.firstname, row.person?.lastname].filter(Boolean).join(' ') || `Employee #${row.employeeid}`,
      }))
    );

    setRooms(roomsRes.data ?? []);
    setAppointments(
      (apptRes.data ?? []).map((a) => ({
        appointmentid: a.appointmentid,
        label: a.appointmenttime
          ? `#${a.appointmentid} — ${new Date(a.appointmenttime).toLocaleString('en-US')}`
          : `#${a.appointmentid}`,
      }))
    );

    // appointment -> client mapping for edit prefill
    void apptClientsRes;

    setLoading(false);
  }, []);

  useEffect(() => {
    void loadOptions();
  }, [loadOptions]);

  function resetClientForm() {
    setEditClientId('');
    setCFirstName('');
    setCLastName('');
    setCAddress('');
    setCCity('');
    setCState('');
    setCZip('');
    setCPhone('');
    setCEmail('');
    setCFoundOut('');
    setCReminder('');
    setCReferredBy('');
  }

  function resetApptForm() {
    setEditApptId('');
    setATime('');
    setADuration('50');
    setACounselor('');
    setAEmployee('');
    setARoom('');
    setANotes('');
    setAClientId('');
    setAAssignment('');
    setAKept('false');
  }

  async function loadClientForEdit(id: string) {
    setSaveError(null);
    setSaveSuccess(null);
    if (!id) {
      resetClientForm();
      return;
    }
    const personId = Number(id);
    const [personRes, clientRes] = await Promise.all([
      supabase
        .schema('raft')
        .from('person')
        .select('personid, firstname, lastname, address, city, state, zip, phone, email')
        .eq('personid', personId)
        .maybeSingle(),
      supabase
        .schema('raft')
        .from('client')
        .select('clientid, foundout, remindermethod, referredby')
        .eq('clientid', personId)
        .maybeSingle(),
    ]);
    if (personRes.error || clientRes.error) {
      setSaveError(personRes.error?.message ?? clientRes.error?.message ?? 'Failed to load client.');
      return;
    }
    const p = personRes.data;
    const c = clientRes.data;
    if (!p) {
      setSaveError('Client not found.');
      return;
    }
    setCFirstName(p.firstname ?? '');
    setCLastName(p.lastname ?? '');
    setCAddress(p.address ?? '');
    setCCity(p.city ?? '');
    setCState(p.state ?? '');
    setCZip(p.zip ?? '');
    setCPhone(p.phone ?? '');
    setCEmail(p.email ?? '');
    setCFoundOut(c?.foundout ?? '');
    setCReminder(c?.remindermethod ?? '');
    setCReferredBy(c?.referredby != null ? String(c.referredby) : '');
  }

  async function loadApptForEdit(id: string) {
    setSaveError(null);
    setSaveSuccess(null);
    if (!id) {
      resetApptForm();
      return;
    }
    const apptId = Number(id);
    const apptRes = await supabase
      .schema('raft')
      .from('appointment')
      .select(
        'appointmentid, appointmenttime, duration, counselorid, employeeid, roomnumber, notes'
      )
      .eq('appointmentid', apptId)
      .maybeSingle();
    if (apptRes.error) {
      setSaveError(apptRes.error.message);
      return;
    }
    const a = apptRes.data;
    if (!a) {
      setSaveError('Appointment not found.');
      return;
    }
    setATime(a.appointmenttime ? a.appointmenttime.slice(0, 16) : '');
    setADuration(a.duration != null ? String(a.duration) : '');
    setACounselor(String(a.counselorid));
    setAEmployee(String(a.employeeid));
    setARoom(String(a.roomnumber));
    setANotes(canSeeNotes ? a.notes ?? '' : '');

    const schedRes = await supabase
      .schema('raft')
      .from('scheduledfor')
      .select('clientid, assignment, kept')
      .eq('appointmentid', apptId)
      .limit(1)
      .maybeSingle();
    if (!schedRes.error && schedRes.data) {
      setAClientId(String(schedRes.data.clientid));
      setAAssignment(canSeeAssignment ? schedRes.data.assignment ?? '' : '');
      setAKept(schedRes.data.kept ? 'true' : 'false');
    }
  }

  async function saveClient(e: React.FormEvent) {
    e.preventDefault();
    setSaveError(null);
    setSaveSuccess(null);
    setBusy(true);

    const personFields = {
      firstname: cFirstName.trim() || null,
      lastname: cLastName.trim() || null,
      address: cAddress.trim() || null,
      city: cCity.trim() || null,
      state: cState.trim() || null,
      zip: cZip.trim() || null,
      phone: cPhone.trim() || null,
      email: cEmail.trim() || null,
    };
    const clientFields = {
      foundout: cFoundOut.trim() || null,
      remindermethod: cReminder.trim() || null,
      ...(cReferredBy ? { referredby: Number(cReferredBy) } : {}),
    };

    try {
      if (mode === 'add') {
        const { data: personRows, error: pErr } = await supabase
          .schema('raft')
          .from('person')
          .insert(personFields)
          .select('personid')
          .single();
        if (pErr) throw pErr;
        const personId = personRows.personid;
        const { error: cErr } = await supabase
          .schema('raft')
          .from('client')
          .insert({ clientid: personId, ...clientFields });
        if (cErr) throw cErr;
        setSaveSuccess(`Client ${personFields.firstname} ${personFields.lastname} added.`);
      } else {
        const personId = Number(editClientId);
        const { error: pErr } = await supabase
          .schema('raft')
          .from('person')
          .update(personFields)
          .eq('personid', personId);
        if (pErr) throw pErr;
        const { error: cErr } = await supabase
          .schema('raft')
          .from('client')
          .update(clientFields)
          .eq('clientid', personId);
        if (cErr) throw cErr;
        setSaveSuccess('Client updated.');
      }
      await loadOptions();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setBusy(false);
    }
  }

  async function saveAppointment(e: React.FormEvent) {
    e.preventDefault();
    setSaveError(null);
    setSaveSuccess(null);
    setBusy(true);

    try {
      const apptFields: Record<string, unknown> = {
        appointmenttime: aTime ? new Date(aTime).toISOString() : null,
        duration: aDuration ? Number(aDuration) : null,
        counselorid: Number(aCounselor),
        employeeid: Number(aEmployee),
        roomnumber: Number(aRoom),
      };
      if (canSeeNotes) apptFields.notes = aNotes.trim() || null;

      let apptId: number;
      if (mode === 'add') {
        const { data, error: aErr } = await supabase
          .schema('raft')
          .from('appointment')
          .insert(apptFields)
          .select('appointmentid')
          .single();
        if (aErr) throw aErr;
        apptId = data.appointmentid;
      } else {
        apptId = Number(editApptId);
        const { error: aErr } = await supabase
          .schema('raft')
          .from('appointment')
          .update(apptFields)
          .eq('appointmentid', apptId);
        if (aErr) throw aErr;
      }

      if (aClientId) {
        const schedFields: Record<string, unknown> = { kept: aKept === 'true' };
        if (canSeeAssignment) schedFields.assignment = aAssignment.trim() || null;
        const { error: sErr } = await supabase
          .schema('raft')
          .from('scheduledfor')
          .upsert(
            { appointmentid: apptId, clientid: Number(aClientId), ...schedFields },
            { onConflict: 'appointmentid,clientid' }
          );
        if (sErr) throw sErr;
      }

      setSaveSuccess(mode === 'add' ? `Appointment #${apptId} scheduled.` : 'Appointment updated.');
      await loadOptions();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setBusy(false);
    }
  }

  const showApptFields = recordType === 'appointment';

  return (
    <Layout
      route="record"
      navigate={navigate}
      title="Add or Edit a Record"
      subtitle={
        caps.isAdmin
          ? 'Full access: clients, people and scheduling, including wages.'
          : caps.isScheduler
            ? 'You can add and edit people, clients, rooms and appointments. Wage, notes and assignment fields are hidden.'
            : 'You can update appointment notes, assignments and kept status only.'
      }
    >
      <div className="mb-6 flex flex-wrap gap-2">
        {(['client', 'appointment', 'person'] as RecordType[]).map((t) => (
          <button
            key={t}
            onClick={() => {
              setRecordType(t);
              setSaveError(null);
              setSaveSuccess(null);
            }}
            disabled={t === 'person'}
            className={`rounded-full px-4 py-2 text-sm font-medium capitalize transition ${
              recordType === t
                ? 'bg-teal-700 text-white'
                : t === 'person'
                  ? 'cursor-not-allowed bg-stone-100 text-stone-400'
                  : 'bg-white text-stone-600 ring-1 ring-stone-200 hover:bg-stone-50'
            }`}
            title={t === 'person' ? 'Use the client form to add people (a client row requires a person row).' : undefined}
          >
            {t === 'person' ? 'Person (via Client form)' : t}
          </button>
        ))}
      </div>

      {loading && (
        <div className="flex items-center justify-center gap-2 py-12 text-sm text-stone-500">
          <Loader2 className="h-5 w-5 animate-spin" /> Loading options…
        </div>
      )}

      {loadError && (
        <div className="flex items-start gap-2 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 ring-1 ring-red-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{loadError}</span>
        </div>
      )}

      {!loading && !loadError && (
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-6 flex gap-2">
            {(['add', 'edit'] as const).map((m) => (
              <button
                key={m}
                onClick={() => {
                  setMode(m);
                  setSaveError(null);
                  setSaveSuccess(null);
                  if (m === 'add') {
                    resetClientForm();
                    resetApptForm();
                  }
                }}
                className={`rounded-lg px-4 py-2 text-sm font-medium capitalize transition ${
                  mode === m ? 'bg-stone-900 text-white' : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                }`}
              >
                {m === 'add' ? (
                  <span className="flex items-center gap-1.5">
                    <Plus className="h-4 w-4" /> Add new
                  </span>
                ) : (
                  <span className="flex items-center gap-1.5">
                    <Save className="h-4 w-4" /> Edit existing
                  </span>
                )}
              </button>
            ))}
          </div>

          {recordType === 'client' && (
            <form onSubmit={saveClient} className="space-y-4">
              {mode === 'edit' && (
                <div>
                  <label className={labelCls} htmlFor="editClient">Client</label>
                  <select
                    id="editClient"
                    required
                    value={editClientId}
                    onChange={(e) => {
                      setEditClientId(e.target.value);
                      void loadClientForEdit(e.target.value);
                    }}
                    className={inputCls}
                  >
                    <option value="">Choose a client…</option>
                    {clients.map((c) => (
                      <option key={c.clientid} value={c.clientid}>
                        {c.label} (#{c.clientid})
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                <div><label className={labelCls} htmlFor="cf">First name</label><input id="cf" className={inputCls} value={cFirstName} onChange={(e) => setCFirstName(e.target.value)} /></div>
                <div><label className={labelCls} htmlFor="cl">Last name</label><input id="cl" className={inputCls} value={cLastName} onChange={(e) => setCLastName(e.target.value)} /></div>
                <div><label className={labelCls} htmlFor="ca">Address</label><input id="ca" className={inputCls} value={cAddress} onChange={(e) => setCAddress(e.target.value)} /></div>
                <div><label className={labelCls} htmlFor="cc">City</label><input id="cc" className={inputCls} value={cCity} onChange={(e) => setCCity(e.target.value)} /></div>
                <div><label className={labelCls} htmlFor="cs">State</label><input id="cs" className={inputCls} maxLength={2} value={cState} onChange={(e) => setCState(e.target.value)} /></div>
                <div><label className={labelCls} htmlFor="cz">ZIP</label><input id="cz" className={inputCls} value={cZip} onChange={(e) => setCZip(e.target.value)} /></div>
                <div><label className={labelCls} htmlFor="cp">Phone</label><input id="cp" className={inputCls} value={cPhone} onChange={(e) => setCPhone(e.target.value)} /></div>
                <div><label className={labelCls} htmlFor="ce">Email</label><input id="ce" type="email" className={inputCls} value={cEmail} onChange={(e) => setCEmail(e.target.value)} /></div>
                <div><label className={labelCls} htmlFor="cfo">Found out via</label><input id="cfo" className={inputCls} value={cFoundOut} onChange={(e) => setCFoundOut(e.target.value)} /></div>
                <div><label className={labelCls} htmlFor="crm">Reminder method</label><input id="crm" className={inputCls} value={cReminder} onChange={(e) => setCReminder(e.target.value)} /></div>
                <div>
                  <label className={labelCls} htmlFor="crb">Referred by (client)</label>
                  <select id="crb" value={cReferredBy} onChange={(e) => setCReferredBy(e.target.value)} className={inputCls}>
                    <option value="">— none —</option>
                    {clients.filter((c) => c.clientid !== Number(editClientId || 0)).map((c) => (
                      <option key={c.clientid} value={c.clientid}>{c.label}</option>
                    ))}
                  </select>
                </div>
              </div>
              <button type="submit" disabled={busy} className="flex items-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-60">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {mode === 'add' ? 'Add client' : 'Save changes'}
              </button>
            </form>
          )}

          {showApptFields && (
            <form onSubmit={saveAppointment} className="space-y-4">
              {!canSchedule && (
                <div className="flex items-start gap-2 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800 ring-1 ring-amber-200">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>Your role cannot schedule appointments. You can update notes, assignment and kept status on existing appointments only.</span>
                </div>
              )}
              {mode === 'edit' && (
                <div>
                  <label className={labelCls} htmlFor="editAppt">Appointment</label>
                  <select
                    id="editAppt"
                    required
                    value={editApptId}
                    onChange={(e) => {
                      setEditApptId(e.target.value);
                      void loadApptForEdit(e.target.value);
                    }}
                    className={inputCls}
                  >
                    <option value="">Choose an appointment…</option>
                    {appointments.map((a) => (
                      <option key={a.appointmentid} value={a.appointmentid}>{a.label}</option>
                    ))}
                  </select>
                </div>
              )}
              <fieldset disabled={!canSchedule} className={canSchedule ? '' : 'opacity-60'}>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div><label className={labelCls} htmlFor="at">Date &amp; time</label><input id="at" type="datetime-local" className={inputCls} value={aTime} onChange={(e) => setATime(e.target.value)} /></div>
                  <div><label className={labelCls} htmlFor="ad">Duration (minutes)</label><input id="ad" type="number" className={inputCls} value={aDuration} onChange={(e) => setADuration(e.target.value)} /></div>
                  <div>
                    <label className={labelCls} htmlFor="ac">Counselor</label>
                    <select id="ac" required className={inputCls} value={aCounselor} onChange={(e) => setACounselor(e.target.value)}>
                      <option value="">Choose…</option>
                      {counselors.map((c) => <option key={c.counselorid} value={c.counselorid}>{c.label}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls} htmlFor="ae">Booked by (employee)</label>
                    <select id="ae" required className={inputCls} value={aEmployee} onChange={(e) => setAEmployee(e.target.value)}>
                      <option value="">Choose…</option>
                      {employees.map((em) => <option key={em.employeeid} value={em.employeeid}>{em.label}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls} htmlFor="ar">Room</label>
                    <select id="ar" required className={inputCls} value={aRoom} onChange={(e) => setARoom(e.target.value)}>
                      <option value="">Choose…</option>
                      {rooms.map((r) => (
                        <option key={r.roomnumber} value={r.roomnumber}>
                          {r.roomname ? `${r.roomname} (#${r.roomnumber})` : `Room ${r.roomnumber}`}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </fieldset>
              <div>
                <label className={labelCls} htmlFor="an">Notes</label>
                <textarea id="an" rows={3} className={inputCls} value={aNotes} onChange={(e) => setANotes(e.target.value)} disabled={!canSeeNotes} placeholder={canSeeNotes ? '' : 'Hidden for your role'} />
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className={labelCls} htmlFor="acl">Client</label>
                  <select id="acl" className={inputCls} value={aClientId} onChange={(e) => setAClientId(e.target.value)}>
                    <option value="">— none —</option>
                    {clients.map((c) => <option key={c.clientid} value={c.clientid}>{c.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls} htmlFor="ak">Kept</label>
                  <select id="ak" className={inputCls} value={aKept} onChange={(e) => setAKept(e.target.value)}>
                    <option value="false">No</option>
                    <option value="true">Yes</option>
                  </select>
                </div>
              </div>
              <div>
                <label className={labelCls} htmlFor="aas">Assignment</label>
                <textarea id="aas" rows={2} className={inputCls} value={aAssignment} onChange={(e) => setAAssignment(e.target.value)} disabled={!canSeeAssignment} placeholder={canSeeAssignment ? '' : 'Hidden for your role'} />
              </div>
              <button type="submit" disabled={busy} className="flex items-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-60">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {mode === 'add' ? 'Schedule appointment' : 'Save changes'}
              </button>
            </form>
          )}

          {saveError && (
            <div className="mt-4 flex items-start gap-2 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 ring-1 ring-red-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{saveError}</span>
            </div>
          )}
          {saveSuccess && (
            <div className="mt-4 flex items-start gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700 ring-1 ring-emerald-200">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{saveSuccess}</span>
            </div>
          )}
        </div>
      )}
    </Layout>
  );
}

# Project memory

## Product intent & audience

- Static-hostable front desk site for Richmond Area Family Therapy (RAFT), a family therapy practice.
- Exactly four screens: Home (post-sign-in hub), Client lookup, Dashboard (stats), Add/Edit records — all cross-linked.
- Auth gate before any data; Supabase email/password sign-in only (no sign-up / forgot-password).
- Built with Vite + React; deployed as static build (hash routing) to Vercel from public GitHub.

## Brand personality & voice

- Professional, calm front-desk tool; concise operational UI copy.
- Role labels displayed as badges: Administrator / Scheduler / Counselor.

## Visual design & UX direction

- Tailwind CSS, lucide-react icons; card-based Home screen linking to other screens.
- Header layout on every screen: nav, signed-in email, role badge, sign-out button.
- Dashboard: count cards (total clients, appointments by counselor, room usage) plus recent-appointments list — data is historical (Oct 2024), so avoid "today" assumptions.
- Client lookup: search by name/email → contact info, appointments (counselor, room, duration, kept), families with per-family roles.
- Add/Edit: role-appropriate forms; hide forbidden controls (wage, notes, assignment per role); no delete UI anywhere.

## Decisions, constraints & rationale

- Supabase project: `ncenqcqzmolamcwlazba.supabase.co`, publishable key, `db.schema: 'raft'`; supabase-js already a dependency; no extra UI/icon packages.
- Role claim read from access token: `raft_admin`, `raft_scheduler`, `raft_counselor`.
  - Admin: full read/write incl. `employee.wage`.
  - Scheduler: people/clients/rooms/scheduling write; must NOT see `employee.wage`, `appointment.notes`, `scheduledfor.assignment`.
  - Counselor: read all except wages; update only `appointment.notes`, `scheduledfor.assignment`, `scheduledfor.kept`; cannot schedule.
- Rely on existing Supabase grants for enforcement in addition to hidden controls; never `select('*')` — explicit column lists everywhere.
- DB is strictly existing/read-only from app side: no migrations, no table/policy changes; ask user for missing data instead of inventing.
- Schema naming: PostgreSQL identifiers lowercase; joins follow the given CREATE TABLE structure (Person ↔ Client/Counselor/Employee/Family_Member, Appointment → ScheduledFor, Family → Member_In_Family → Member_Role).
- Session persistence across reloads via Supabase auth session.
- Auto-generated IDs (Person starts at 100, Appointment 1000, Family 500, Role 600) — no client-side ID generation or DB helper functions.

## Open questions & assumptions

- ⚠️ The connected Supabase project has no `raft` schema or tables (only empty `public`); app will error until real database is attached. User must confirm/restore it — app code already targets `raft`.
- Assumed hash-based routing suffices for Vercel static deploy (no rewrites needed).
- Wage/notes/assignment enforcement is defense-in-depth; actual security depends on existing RLS/grants not yet verifiable (empty DB).
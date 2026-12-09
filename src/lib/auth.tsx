import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { supabase } from './supabase';
import type { Session, User } from '@supabase/supabase-js';

export type Role = 'raft_admin' | 'raft_scheduler' | 'raft_counselor';

export interface RoleCapabilities {
  role: Role | null;
  label: string;
  isAdmin: boolean;
  isScheduler: boolean;
  isCounselor: boolean;
  canSeeWage: boolean; // admin only
  canSeeAppointmentNotes: boolean; // admin + scheduler... per spec scheduler must NOT see notes
  canSeeAssignment: boolean; // scheduler must NOT see assignment
  canSchedule: boolean; // admin + scheduler
  canEditAll: boolean; // admin
}

const ROLE_LABELS: Record<Role, string> = {
  raft_admin: 'Administrator',
  raft_scheduler: 'Scheduler',
  raft_counselor: 'Counselor',
};

export function readRole(user: User | null): Role | null {
  if (!user) return null;
  const ROLES: Role[] = ['raft_admin', 'raft_scheduler', 'raft_counselor'];
  const pick = (v: unknown): Role | null => {
    if (Array.isArray(v)) {
      for (const r of ROLES) if (v.includes(r)) return r;
      return null;
    }
    if (typeof v === 'string' && (ROLES as string[]).includes(v)) return v as Role;
    return null;
  };
  const app = user.app_metadata as Record<string, unknown> | undefined;
  return pick(app?.roles) ?? pick(app?.role);
}

export function capabilitiesFor(role: Role | null): RoleCapabilities {
  const isAdmin = role === 'raft_admin';
  const isScheduler = role === 'raft_scheduler';
  const isCounselor = role === 'raft_counselor';
  return {
    role,
    label: role ? ROLE_LABELS[role] : 'Signed out',
    isAdmin,
    isScheduler,
    isCounselor,
    canSeeWage: isAdmin,
    // scheduler: no appointment.notes, no scheduledfor.assignment
    canSeeAppointmentNotes: isAdmin || isCounselor,
    canSeeAssignment: isAdmin || isCounselor,
    canSchedule: isAdmin || isScheduler,
    canEditAll: isAdmin,
  };
}

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  role: Role | null;
  caps: RoleCapabilities;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth
      .getSession()
      .then(({ data }) => setSession(data.session))
      .catch(() => setSession(null))
      .finally(() => setLoading(false));

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });
    return () => subscription.unsubscribe();
  }, []);

  const value: AuthContextValue = {
    session,
    user: session?.user ?? null,
    role: readRole(session?.user ?? null),
    caps: capabilitiesFor(readRole(session?.user ?? null)),
    loading,
    signIn: async (email, password) => {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      return { error: error ? error.message : null };
    },
    signOut: async () => {
      await supabase.auth.signOut();
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

import { AuthProvider, useAuth } from '@/lib/auth';
import { useRoute } from '@/lib/router';
import SignIn from '@/screens/SignIn';
import Home from '@/screens/Home';
import ClientLookup from '@/screens/ClientLookup';
import Dashboard from '@/screens/Dashboard';
import RecordEditor from '@/screens/RecordEditor';
import { Loader2 } from 'lucide-react';

function Shell() {
  const { session, loading } = useAuth();
  const [route, navigate] = useRoute();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center gap-2 bg-stone-100 text-sm text-stone-500">
        <Loader2 className="h-5 w-5 animate-spin" /> Loading…
      </div>
    );
  }

  if (!session) {
    return <SignIn />;
  }

  switch (route) {
    case 'lookup':
      return <ClientLookup navigate={navigate} />;
    case 'dashboard':
      return <Dashboard navigate={navigate} />;
    case 'record':
      return <RecordEditor navigate={navigate} />;
    default:
      return <Home navigate={navigate} />;
  }
}

export default function App() {
  return (
    <AuthProvider>
      <Shell />
    </AuthProvider>
  );
}

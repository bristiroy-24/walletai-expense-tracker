import { Navigate, Outlet, useLocation } from 'react-router';
import { Loader2 } from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';

function Splash() {
  return (
    <div className="grid min-h-screen place-items-center text-slate-500" role="status">
      <span className="flex items-center gap-2 text-sm"><Loader2 size={18} className="animate-spin text-violet-600" />Restoring your session…</span>
    </div>
  );
}

/** Dashboard, analytics, budgets, goals: signed-in users only; others go to /signin and come back afterwards. */
export function ProtectedRoute() {
  const status = useAuthStore((s) => s.status);
  const location = useLocation();
  if (status === 'checking') return <Splash />;
  if (status !== 'authenticated') return <Navigate to="/signin" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}

/** /signin and /signup: signed-in users are sent to where they were going (default /dashboard). */
export function PublicOnlyRoute() {
  const status = useAuthStore((s) => s.status);
  const from = (useLocation().state as { from?: string } | null)?.from;
  if (status === 'checking') return <Splash />;
  if (status === 'authenticated') return <Navigate to={from && from !== '/signin' ? from : '/dashboard'} replace />;
  return <Outlet />;
}

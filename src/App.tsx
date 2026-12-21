import { useEffect } from 'react';
import { createHashRouter, Navigate, RouterProvider } from 'react-router';
import { AppShell } from './components/AppShell';
import { SignInPage } from './components/auth/SignInPage';
import { SignUpPage } from './components/auth/SignUpPage';
import { ProtectedRoute, PublicOnlyRoute } from './routes/guards';
import { useAuthStore } from './store/useAuthStore';
import { startSessionData } from './services/sessionData';

/**
 * Routes. Hash-based (`#/dashboard`) so the static build works on any host without server rewrites.
 *   public only:  /signin, /signup
 *   protected:    /dashboard, /analytics, /budgets, /goals
 */
const router = createHashRouter([
  {
    element: <PublicOnlyRoute />,
    children: [
      { path: '/signin', element: <SignInPage /> },
      { path: '/signup', element: <SignUpPage /> },
    ],
  },
  {
    element: <ProtectedRoute />,
    children: [
      { path: '/dashboard', element: <AppShell view="home" /> },
      { path: '/analytics', element: <AppShell view="charts" /> },
      { path: '/budgets', element: <AppShell view="budget" /> },
      { path: '/goals', element: <AppShell view="goals" /> },
    ],
  },
  { path: '*', element: <Navigate to="/dashboard" replace /> },
]);

startSessionData();

export default function App() {
  const bootstrap = useAuthStore((s) => s.bootstrap);
  useEffect(() => { void bootstrap(); }, [bootstrap]);
  return <RouterProvider router={router} />;
}

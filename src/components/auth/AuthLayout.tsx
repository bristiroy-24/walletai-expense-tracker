import { NavLink } from 'react-router';
import { Sparkles } from 'lucide-react';

/** Shared frame for Sign In / Sign Up: brand, toggle between the two views, then the form. */
export function AuthLayout({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  const tab = ({ isActive }: { isActive: boolean }) =>
    `flex-1 rounded-lg py-2 text-center text-sm transition ${isActive ? 'bg-white font-semibold text-violet-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`;
  return (
    <div className="grid min-h-screen place-items-center bg-[radial-gradient(60rem_30rem_at_10%_-10%,rgba(168,85,247,0.25),transparent),radial-gradient(50rem_30rem_at_100%_0%,rgba(251,146,60,0.2),transparent),radial-gradient(40rem_30rem_at_50%_110%,rgba(236,72,153,0.14),transparent)] px-4 py-10">
      <main className="w-full max-w-md">
        <div className="mb-6 text-center">
          <div className="inline-flex items-center gap-1.5 bg-gradient-to-r from-violet-600 via-fuchsia-500 to-orange-500 bg-clip-text text-3xl font-bold text-transparent">
            <Sparkles size={26} className="text-fuchsia-500" /> WalletAI
          </div>
          <p className="mt-1 text-sm text-slate-500">Smart, AI-assisted money tracking</p>
        </div>
        <section className="card p-6 shadow-xl shadow-violet-500/10">
          <nav className="mb-5 flex gap-1 rounded-xl bg-slate-100 p-1" aria-label="Account">
            <NavLink to="/signin" className={tab}>Sign in</NavLink>
            <NavLink to="/signup" className={tab}>Sign up</NavLink>
          </nav>
          <h1 className="text-xl font-semibold text-slate-900">{title}</h1>
          <p className="mb-5 mt-0.5 text-sm text-slate-500">{subtitle}</p>
          {children}
        </section>
      </main>
    </div>
  );
}

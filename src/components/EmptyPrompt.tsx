import type { ReactNode } from 'react';

export function EmptyPrompt({ icon, title, text, cta, onClick }: { icon: ReactNode; title: string; text: string; cta: string; onClick: () => void }) {
  return (
    <div className="card flex flex-col items-center px-6 py-12 text-center">
      <div className="mb-4 rounded-2xl bg-gradient-to-br from-violet-500/20 to-fuchsia-500/20 p-4 text-violet-600">{icon}</div>
      <h2 className="text-xl font-semibold">{title}</h2>
      <p className="mt-1 max-w-sm text-sm text-slate-500">{text}</p>
      <button onClick={onClick} className="btn mt-5 bg-violet-600 px-5 text-white hover:bg-violet-500">{cta}</button>
    </div>
  );
}

import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useMonthlyStats } from '../hooks/useWalletStats';
import { inr, monthLabel } from '../utils/format';
import { useInsightsFilter } from '../store/useInsightsFilter';

const tooltip = {
  contentStyle: { background: '#ffffff', border: '1px solid #334155', borderRadius: 12, fontSize: 12 },
  itemStyle: { color: '#0f172a' },
  formatter: (v: unknown) => inr(Number(v)),
};
const axis = { stroke: '#64748b', fontSize: 11, tickLine: false, axisLine: false };

/** Pie (category split), Area (6-month trend) and Bar (this vs last month per category). */
export function ChartsPanel({ compact = false }: { compact?: boolean }) {
  const { monthly, pie, comparison, curKey } = useMonthlyStats();
  const setCategory = useInsightsFilter((s) => s.setCategory);
  const total = pie.reduce((a, p) => a + p.value, 0);

  return (
    <div className={`grid gap-4 ${compact ? 'lg:grid-cols-2' : 'lg:grid-cols-2'}`}>
      <ChartCard title={`Spending by category · ${monthLabel(curKey)} · tap a slice for insights`}>
        {pie.length === 0 ? <Empty /> : (
          <div className="flex h-64 items-center">
            <ResponsiveContainer width="60%" height="100%">
              <PieChart>
                <Pie data={pie} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="88%" paddingAngle={2} stroke="none" className="cursor-pointer" onClick={(d: { name?: string }) => d.name && setCategory(d.name)}>
                  {pie.map((p) => <Cell key={p.name} fill={p.color} />)}
                </Pie>
                <Tooltip {...tooltip} />
                <text x="50%" y="50%" textAnchor="middle" dominantBaseline="middle" fill="#0f172a" fontSize={14} fontWeight={600}>{inr(total)}</text>
              </PieChart>
            </ResponsiveContainer>
            <ul className="w-[40%] space-y-1.5 text-xs">
              {pie.slice(0, 6).map((p) => (
                <li key={p.name} className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: p.color }} />
                  <span className="flex-1 truncate text-slate-700">{p.name}</span>
                  <span className="text-slate-500">{Math.round((p.value / total) * 100)}%</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </ChartCard>

      <ChartCard title="Income vs expense trend · 6 months">
        <ResponsiveContainer width="100%" height={256}>
          <AreaChart data={monthly} margin={{ left: -10, right: 8, top: 8 }}>
            <defs>
              <linearGradient id="gExp" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#f43f5e" stopOpacity={0.4} /><stop offset="100%" stopColor="#f43f5e" stopOpacity={0} /></linearGradient>
              <linearGradient id="gInc" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#10b981" stopOpacity={0.4} /><stop offset="100%" stopColor="#10b981" stopOpacity={0} /></linearGradient>
            </defs>
            <CartesianGrid stroke="#e2e8f0" vertical={false} />
            <XAxis dataKey="month" {...axis} />
            <YAxis {...axis} tickFormatter={(v: number) => `${Math.round(v / 1000)}k`} />
            <Tooltip {...tooltip} />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Area type="monotone" dataKey="income" name="Income" stroke="#10b981" fill="url(#gInc)" strokeWidth={2} />
            <Area type="monotone" dataKey="expense" name="Expense" stroke="#f43f5e" fill="url(#gExp)" strokeWidth={2} />
          </AreaChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard title="This month vs last month · by category" className="lg:col-span-2">
        {comparison.length === 0 ? <Empty /> : (
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={comparison} margin={{ left: -10, right: 8, top: 8 }}>
              <CartesianGrid stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="name" {...axis} interval={0} angle={-20} textAnchor="end" height={50} />
              <YAxis {...axis} />
              <Tooltip {...tooltip} cursor={{ fill: '#f1f5f9' }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="previous" name="Last month" fill="#cbd5e1" radius={[6, 6, 0, 0]} />
              <Bar dataKey="current" name="This month" fill="#a855f7" radius={[6, 6, 0, 0]} className="cursor-pointer" onClick={(d: { name?: string }) => d.name && setCategory(d.name)} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </ChartCard>
    </div>
  );
}

function ChartCard({ title, children, className = '' }: { title: string; children: React.ReactNode; className?: string }) {
  return <section className={`card p-4 ${className}`}><h3 className="mb-3 text-sm font-semibold text-slate-700">{title}</h3>{children}</section>;
}
const Empty = () => <div className="grid h-64 place-items-center text-sm text-slate-500">No expenses recorded for this month yet.</div>;

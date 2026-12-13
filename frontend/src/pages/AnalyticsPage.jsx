import { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { CheckCircle2, Clock, ShieldCheck, TrendingUp } from 'lucide-react';
import { analyticsApi, extractErrorMessage } from '../services/api';
import StatCard from '../components/StatCard';

const CATEGORY_COLORS = [
  '#4f46e5',
  '#0ea5e9',
  '#10b981',
  '#f59e0b',
  '#ec4899',
  '#8b5cf6',
  '#64748b',
];

export default function AnalyticsPage() {
  const [days, setDays] = useState(14);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await analyticsApi.get(days);
        setData(res.data);
      } catch (err) {
        setError(extractErrorMessage(err));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [days]);

  const overview = data?.overview || {};
  const trends = data?.trends || [];
  const categoryDist = data?.categoryDistribution || [];
  const teamDist = data?.teamDistribution || [];
  const agentPerf = data?.agentPerformance || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            SLA & Support Performance Analytics
          </h2>
          <p className="text-sm text-slate-500">
            Complaint trends, resolution velocity, team loads, and agent SLA compliance.
          </p>
        </div>

        <select
          className="input-field w-auto"
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
        >
          <option value={7}>Last 7 Days</option>
          <option value={14}>Last 14 Days</option>
          <option value={30}>Last 30 Days</option>
        </select>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Resolution Rate"
          value={loading ? '—' : `${overview.resolutionRate ?? 0}%`}
          subtitle={`${overview.resolvedComplaints ?? 0} of ${overview.totalComplaints ?? 0} tickets`}
          icon={TrendingUp}
          accent="indigo"
        />
        <StatCard
          title="SLA Compliance"
          value={loading ? '—' : `${overview.slaComplianceRate ?? 100}%`}
          subtitle={`${overview.overdueComplaints ?? 0} active breached`}
          icon={ShieldCheck}
          accent="emerald"
        />
        <StatCard
          title="Avg Resolution Time"
          value={loading ? '—' : `${overview.avgResolutionTimeHours ?? 0}h`}
          subtitle="Across resolved complaints"
          icon={CheckCircle2}
          accent="sky"
        />
        <StatCard
          title="Avg First Response"
          value={loading ? '—' : `${overview.avgResponseTimeMinutes ?? 0}m`}
          subtitle="Time to initial triage"
          icon={Clock}
          accent="violet"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Complaint Trends */}
        <div className="card p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-1">
            Complaint Intake vs. Resolution Trends
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Daily complaints created vs. resolved over the selected window
          </p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trends}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip />
                <Legend />
                <Area
                  type="monotone"
                  dataKey="created"
                  name="Created"
                  stroke="#4f46e5"
                  fill="#e0e7ff"
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="resolved"
                  name="Resolved"
                  stroke="#10b981"
                  fill="#d1fae5"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Category Breakdown */}
        <div className="card p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-1">
            Recurring Complaint Categories
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Identify top drivers of customer friction
          </p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={categoryDist}
                  dataKey="count"
                  nameKey="category"
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={95}
                  paddingAngle={3}
                >
                  {categoryDist.map((entry, idx) => (
                    <Cell
                      key={entry.category}
                      fill={CATEGORY_COLORS[idx % CATEGORY_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Team Distribution & Agent Performance */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="card p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-1">
            Team Volume & Overdue Comparison
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Active, resolved, and overdue counts per support team
          </p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={teamDist}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="team" tick={{ fontSize: 10, fill: '#64748b' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="active" name="Active" fill="#6366f1" radius={[4, 4, 0, 0]} />
                <Bar dataKey="resolved" name="Resolved" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="overdue" name="Overdue" fill="#e11d48" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-4">
            <h3 className="text-sm font-semibold text-slate-900">
              Agent Performance Scorecard
            </h3>
            <p className="text-xs text-slate-500">
              Individual resolution count, average speed, and SLA compliance
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Agent</th>
                  <th className="px-4 py-3">Active</th>
                  <th className="px-4 py-3">Resolved</th>
                  <th className="px-4 py-3">Avg Resolve</th>
                  <th className="px-4 py-3">SLA %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {agentPerf.map((a) => (
                  <tr key={a.id}>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{a.name}</div>
                      <div className="text-xs text-slate-500">{a.team}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {a.activeTickets}/{a.maxActiveTickets}
                    </td>
                    <td className="px-4 py-3 font-medium text-emerald-700">
                      {a.resolvedTickets}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {a.avgResolutionTimeHours ? `${a.avgResolutionTimeHours}h` : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                        {a.slaComplianceRate}%
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

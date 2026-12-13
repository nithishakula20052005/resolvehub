import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Ticket,
  FolderOpen,
  CheckCircle2,
  AlertTriangle,
  Plus,
  ArrowRight,
  Clock,
  ShieldAlert,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
  AreaChart,
  Area,
  CartesianGrid,
} from 'recharts';
import {
  agentsApi,
  analyticsApi,
  complaintsApi,
  extractErrorMessage,
} from '../services/api';
import StatCard from '../components/StatCard';
import PriorityBadge from '../components/PriorityBadge';
import StatusBadge from '../components/StatusBadge';
import SlaBadge from '../components/SlaBadge';
import ComplaintModal from '../components/ComplaintModal';

const PRIORITY_COLORS = {
  critical: '#e11d48',
  high: '#d97706',
  medium: '#4f46e5',
  low: '#64748b',
};

export default function DashboardPage() {
  const [analytics, setAnalytics] = useState(null);
  const [urgentComplaints, setUrgentComplaints] = useState([]);
  const [agents, setAgents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const loadDashboard = async () => {
    setLoading(true);
    setError('');
    try {
      const [analyticsRes, complaintsRes, agentsRes] = await Promise.all([
        analyticsApi.get(14),
        complaintsApi.list({ limit: 8, sortBy: 'resolutionDeadline', sortOrder: 'asc' }),
        agentsApi.list(),
      ]);
      setAnalytics(analyticsRes.data);
      setUrgentComplaints(complaintsRes.data || []);
      setAgents(agentsRes.data || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const overview = analytics?.overview || {};
  const priorityDist = analytics?.priorityDistribution || [];
  const trends = analytics?.trends || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Operations Overview
          </h2>
          <p className="text-sm text-slate-500">
            Real-time complaint volume, SLA health, and priority distribution.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link to="/complaints" className="btn-secondary">
            View All Complaints
          </Link>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="btn-primary"
          >
            <Plus className="h-4 w-4" />
            New Complaint
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          Could not load dashboard metrics: {error}. Make sure the ResolveHub backend API is running on port 5000.
        </div>
      )}

      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Complaints"
          value={loading ? '—' : overview.totalComplaints ?? 0}
          subtitle={`${overview.totalAgents ?? 0} active support agents`}
          icon={Ticket}
          accent="indigo"
        />
        <StatCard
          title="Open & Active"
          value={loading ? '—' : overview.activeComplaints ?? 0}
          subtitle={`${overview.openComplaints ?? 0} open · ${overview.inProgressComplaints ?? 0} in progress`}
          icon={FolderOpen}
          accent="sky"
        />
        <StatCard
          title="Resolved Complaints"
          value={loading ? '—' : overview.resolvedComplaints ?? 0}
          subtitle={`${overview.resolutionRate ?? 0}% resolution rate`}
          icon={CheckCircle2}
          accent="emerald"
        />
        <StatCard
          title="Overdue (SLA Breached)"
          value={loading ? '—' : overview.overdueComplaints ?? 0}
          subtitle={`${overview.atRiskComplaints ?? 0} at risk · ${overview.slaComplianceRate ?? 100}% SLA met`}
          icon={AlertTriangle}
          accent="rose"
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Complaint Intake vs. Resolution (14 Days)
              </h3>
              <p className="text-xs text-slate-500">
                Daily volume created across channels vs. resolved tickets
              </p>
            </div>
            <Link
              to="/analytics"
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
            >
              Deep Analytics <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trends}>
                <defs>
                  <linearGradient id="colorCreated" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="colorResolved" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="created"
                  name="Created"
                  stroke="#4f46e5"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#colorCreated)"
                />
                <Area
                  type="monotone"
                  dataKey="resolved"
                  name="Resolved"
                  stroke="#10b981"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#colorResolved)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900">
              Priority Distribution
            </h3>
            <p className="text-xs text-slate-500">
              Breakdown across SLA severity tiers
            </p>
          </div>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={priorityDist} layout="vertical" margin={{ left: 10 }}>
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={65}
                  tick={{ fontSize: 12, fill: '#334155' }}
                />
                <Tooltip />
                <Bar dataKey="count" name="Complaints" radius={[0, 6, 6, 0]}>
                  {priorityDist.map((entry) => (
                    <Cell
                      key={entry.priority}
                      fill={PRIORITY_COLORS[entry.priority] || '#4f46e5'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 pt-3 border-t border-slate-100 text-xs">
            <div className="flex items-center gap-1.5 text-slate-600">
              <Clock className="h-3.5 w-3.5 text-indigo-500" />
              Avg Resp: <strong>{overview.avgResponseTimeMinutes ?? 0}m</strong>
            </div>
            <div className="flex items-center gap-1.5 text-slate-600">
              <ShieldAlert className="h-3.5 w-3.5 text-emerald-500" />
              Avg Resolve: <strong>{overview.avgResolutionTimeHours ?? 0}h</strong>
            </div>
          </div>
        </div>
      </div>

      {/* Upcoming Deadlines & Attention Needed */}
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              SLA Priority Queue
            </h3>
            <p className="text-xs text-slate-500">
              Complaints ordered by nearest or breached resolution deadline
            </p>
          </div>
          <Link
            to="/complaints"
            className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
          >
            Manage Queue →
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3">Ticket</th>
                <th className="px-5 py-3">Customer & Issue</th>
                <th className="px-5 py-3">Team / Agent</th>
                <th className="px-5 py-3">Priority</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">SLA Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {urgentComplaints.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-slate-500">
                    {loading ? 'Loading complaints...' : 'No complaints found.'}
                  </td>
                </tr>
              ) : (
                urgentComplaints.map((c) => (
                  <tr key={c._id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-indigo-600">
                      <Link to={`/complaints/${c.ticketId}`} className="hover:underline">
                        {c.ticketId}
                      </Link>
                    </td>
                    <td className="px-5 py-3.5">
                      <Link
                        to={`/complaints/${c.ticketId}`}
                        className="font-medium text-slate-900 hover:text-indigo-600 block"
                      >
                        {c.title}
                      </Link>
                      <span className="text-xs text-slate-500">
                        {c.customerName} · {c.category}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-xs">
                      <div className="font-medium text-slate-800">{c.team}</div>
                      <div className="text-slate-500">
                        {c.assignedAgent?.name || 'Unassigned'}
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <PriorityBadge priority={c.priority} />
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={c.status} />
                    </td>
                    <td className="px-5 py-3.5">
                      <SlaBadge sla={c.sla} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ComplaintModal
        open={modalOpen}
        agents={agents}
        onClose={() => setModalOpen(false)}
        onSaved={loadDashboard}
      />
    </div>
  );
}

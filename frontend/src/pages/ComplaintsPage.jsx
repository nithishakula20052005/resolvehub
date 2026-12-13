import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  Eye,
  Filter,
  RotateCcw,
} from 'lucide-react';
import {
  agentsApi,
  complaintsApi,
  extractErrorMessage,
} from '../services/api';
import PriorityBadge from '../components/PriorityBadge';
import StatusBadge from '../components/StatusBadge';
import SlaBadge from '../components/SlaBadge';
import ComplaintModal from '../components/ComplaintModal';
import ConfirmDialog from '../components/ConfirmDialog';

export default function ComplaintsPage() {
  const [complaints, setComplaints] = useState([]);
  const [agents, setAgents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [filters, setFilters] = useState({
    search: '',
    status: '',
    priority: '',
    team: '',
    slaStatus: '',
  });

  const [modalOpen, setModalOpen] = useState(false);
  const [editingComplaint, setEditingComplaint] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const cleanParams = Object.fromEntries(
        Object.entries(filters).filter(([, v]) => v !== '')
      );
      const [compRes, agentsRes] = await Promise.all([
        complaintsApi.list(cleanParams),
        agentsApi.list(),
      ]);
      setComplaints(compRes.data || []);
      setAgents(agentsRes.data || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(loadData, 200);
    return () => clearTimeout(timer);
  }, [filters]);

  const handleQuickAssign = async (complaint, agentId) => {
    try {
      if (!agentId) return;
      await complaintsApi.assign(complaint.ticketId, { agentId });
      loadData();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await complaintsApi.remove(deleteTarget.ticketId, true);
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const resetFilters = () =>
    setFilters({ search: '', status: '', priority: '', team: '', slaStatus: '' });

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Complaint Management
          </h2>
          <p className="text-sm text-slate-500">
            Search, triage, assign agents, and enforce SLA resolution deadlines.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingComplaint(null);
            setModalOpen(true);
          }}
          className="btn-primary"
        >
          <Plus className="h-4 w-4" />
          New Complaint
        </button>
      </div>

      {/* Filters */}
      <div className="card p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              className="input-field pl-9"
              placeholder="Search ticket ID, customer, title..."
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value })}
            />
          </div>

          <select
            className="input-field"
            value={filters.status}
            onChange={(e) => setFilters({ ...filters, status: e.target.value })}
          >
            <option value="">All Statuses</option>
            <option value="open">Open</option>
            <option value="in_progress">In Progress</option>
            <option value="pending_customer">Pending Customer</option>
            <option value="resolved">Resolved</option>
            <option value="closed">Closed</option>
          </select>

          <select
            className="input-field"
            value={filters.priority}
            onChange={(e) => setFilters({ ...filters, priority: e.target.value })}
          >
            <option value="">All Priorities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          <select
            className="input-field"
            value={filters.slaStatus}
            onChange={(e) => setFilters({ ...filters, slaStatus: e.target.value })}
          >
            <option value="">All SLA States</option>
            <option value="breached">SLA Breached (Overdue)</option>
            <option value="at_risk">At Risk</option>
            <option value="on_track">On Track</option>
            <option value="met">SLA Met</option>
          </select>

          <div className="flex gap-2">
            <select
              className="input-field"
              value={filters.team}
              onChange={(e) => setFilters({ ...filters, team: e.target.value })}
            >
              <option value="">All Teams</option>
              <option value="Finance Support">Finance Support</option>
              <option value="Technical Support">Technical Support</option>
              <option value="Billing & Refunds">Billing & Refunds</option>
              <option value="Order Operations">Order Operations</option>
              <option value="Account Security">Account Security</option>
              <option value="General Support">General Support</option>
            </select>
            <button
              type="button"
              onClick={resetFilters}
              title="Reset Filters"
              className="btn-secondary px-3"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Filter className="h-3.5 w-3.5" />
            Showing {complaints.length} complaint{complaints.length === 1 ? '' : 's'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Ticket</th>
                <th className="px-4 py-3">Complaint & Customer</th>
                <th className="px-4 py-3">Priority</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Assigned Agent</th>
                <th className="px-4 py-3">SLA Deadline</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {complaints.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-slate-500">
                    {loading ? 'Loading complaints...' : 'No complaints match your filters.'}
                  </td>
                </tr>
              ) : (
                complaints.map((c) => (
                  <tr key={c._id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <Link
                        to={`/complaints/${c.ticketId}`}
                        className="font-mono text-xs font-bold text-indigo-600 hover:underline"
                      >
                        {c.ticketId}
                      </Link>
                      <div className="text-[11px] text-slate-400 capitalize">
                        {c.channel?.replace('_', ' ')}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 max-w-xs">
                      <Link
                        to={`/complaints/${c.ticketId}`}
                        className="font-medium text-slate-900 hover:text-indigo-600 line-clamp-1"
                      >
                        {c.title}
                      </Link>
                      <div className="text-xs text-slate-500 truncate">
                        {c.customerName} · {c.team}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <PriorityBadge priority={c.priority} />
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <StatusBadge status={c.status} />
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <select
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-700 focus:border-indigo-500 focus:outline-none"
                        value={c.assignedAgent?._id || ''}
                        onChange={(e) => handleQuickAssign(c, e.target.value)}
                      >
                        <option value="">Unassigned</option>
                        {agents.map((a) => (
                          <option key={a._id} value={a._id}>
                            {a.name} ({a.team})
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <SlaBadge sla={c.sla} />
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-1">
                        <Link
                          to={`/complaints/${c.ticketId}`}
                          title="View Details"
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600"
                        >
                          <Eye className="h-4 w-4" />
                        </Link>
                        <button
                          type="button"
                          title="Edit"
                          onClick={() => {
                            setEditingComplaint(c);
                            setModalOpen(true);
                          }}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          title="Delete"
                          onClick={() => setDeleteTarget(c)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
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
        complaint={editingComplaint}
        agents={agents}
        onClose={() => setModalOpen(false)}
        onSaved={loadData}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete ${deleteTarget?.ticketId}?`}
        message={`This will permanently delete "${deleteTarget?.title}" for customer ${deleteTarget?.customerName}. This action cannot be undone.`}
        confirmLabel="Delete Complaint"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}

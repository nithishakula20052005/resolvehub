import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  Clock,
  Edit2,
  Mail,
  Phone,
  Trash2,
  UserCheck,
  History,
} from 'lucide-react';
import {
  agentsApi,
  complaintsApi,
  extractErrorMessage,
} from '../services/api';
import PriorityBadge from '../components/PriorityBadge';
import StatusBadge from '../components/StatusBadge';
import SlaBadge, { formatMinutes } from '../components/SlaBadge';
import ComplaintModal from '../components/ComplaintModal';
import ConfirmDialog from '../components/ConfirmDialog';

const STATUS_OPTIONS = [
  { value: 'open', label: 'Open' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'pending_customer', label: 'Pending Customer' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'closed', label: 'Closed' },
];

export default function ComplaintDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [complaint, setComplaint] = useState(null);
  const [agents, setAgents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedStatus, setSelectedStatus] = useState('open');
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [selectedAgentId, setSelectedAgentId] = useState('');
  const [saving, setSaving] = useState(false);

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [closeConfirmOpen, setCloseConfirmOpen] = useState(false);

  const loadDetail = async () => {
    setLoading(true);
    setError('');
    try {
      const [compRes, agentsRes] = await Promise.all([
        complaintsApi.getById(id),
        agentsApi.list(),
      ]);
      const data = compRes.data;
      setComplaint(data);
      setSelectedStatus(data.status);
      setResolutionNotes(data.resolutionNotes || '');
      setSelectedAgentId(data.assignedAgent?._id || '');
      setAgents(agentsRes.data || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDetail();
  }, [id]);

  const handleAssign = async () => {
    if (!selectedAgentId) return;
    setSaving(true);
    setError('');
    try {
      await complaintsApi.assign(complaint.ticketId, {
        agentId: selectedAgentId,
      });
      await loadDetail();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const applyStatusUpdate = async (confirm = false) => {
    setSaving(true);
    setError('');
    try {
      await complaintsApi.updateStatus(complaint.ticketId, {
        status: selectedStatus,
        resolutionNotes,
        confirm,
      });
      setCloseConfirmOpen(false);
      await loadDetail();
    } catch (err) {
      if (err?.response?.data?.requiresConfirmation) {
        setCloseConfirmOpen(true);
      } else {
        setError(extractErrorMessage(err));
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setSaving(true);
    try {
      await complaintsApi.remove(complaint.ticketId, true);
      navigate('/complaints');
    } catch (err) {
      setError(extractErrorMessage(err));
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="card p-8 text-center text-sm text-slate-500">Loading complaint details...</div>;
  }

  if (!complaint) {
    return (
      <div className="card p-8 text-center space-y-3">
        <p className="text-sm text-rose-600">{error || 'Complaint not found.'}</p>
        <Link to="/complaints" className="btn-secondary">
          Back to Complaints
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Link to="/complaints" className="btn-secondary px-3">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-sm font-bold text-indigo-600">
                {complaint.ticketId}
              </span>
              <PriorityBadge priority={complaint.priority} />
              <StatusBadge status={complaint.status} />
              <SlaBadge sla={complaint.sla} />
            </div>
            <h2 className="mt-1 text-xl font-bold text-slate-900">
              {complaint.title}
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setEditOpen(true)}
            className="btn-secondary"
          >
            <Edit2 className="h-4 w-4" />
            Edit
          </button>
          <button
            type="button"
            onClick={() => setDeleteOpen(true)}
            className="btn-danger"
          >
            <Trash2 className="h-4 w-4" />
            Delete
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left: Description & Activity Timeline */}
        <div className="space-y-6 lg:col-span-2">
          <div className="card p-6 space-y-4">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Complaint Description
            </h3>
            <p className="text-sm leading-relaxed text-slate-800 whitespace-pre-line">
              {complaint.description}
            </p>

            {complaint.tags?.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-2">
                {complaint.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Status & Resolution Control */}
          <div className="card p-6 space-y-4">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Workflow & Resolution
            </h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Complaint Status
                </label>
                <select
                  className="input-field"
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                >
                  {STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Support Team
                </label>
                <input
                  readOnly
                  className="input-field bg-slate-50"
                  value={complaint.team}
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Resolution Notes
              </label>
              <textarea
                rows={3}
                className="input-field"
                placeholder="Document actions taken, refund ID, or root cause..."
                value={resolutionNotes}
                onChange={(e) => setResolutionNotes(e.target.value)}
              />
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                disabled={saving}
                onClick={() => applyStatusUpdate(false)}
                className="btn-primary"
              >
                {saving ? 'Updating...' : 'Update Status & Notes'}
              </button>
            </div>
          </div>

          {/* Activity Log */}
          <div className="card p-6">
            <div className="flex items-center gap-2 mb-4">
              <History className="h-4 w-4 text-indigo-600" />
              <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
                Audit & Activity Timeline
              </h3>
            </div>
            <div className="space-y-4">
              {[...(complaint.activityLog || [])].reverse().map((item, idx) => (
                <div
                  key={idx}
                  className="flex gap-3 border-l-2 border-indigo-100 pl-4 py-0.5"
                >
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900">
                        {item.actor} ·{' '}
                        <span className="font-normal text-indigo-600">
                          {item.action.replace(/_/g, ' ')}
                        </span>
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {new Date(item.timestamp).toLocaleString()}
                      </span>
                    </div>
                    {item.note && (
                      <p className="mt-1 text-xs text-slate-600">{item.note}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Customer, Assignment & SLA Sidebar */}
        <div className="space-y-6">
          <div className="card p-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Customer Information
            </h3>
            <div className="text-sm font-medium text-slate-800">
              {complaint.customerName}
            </div>
            {complaint.customerEmail && (
              <div className="flex items-center gap-2 text-xs text-slate-600">
                <Mail className="h-3.5 w-3.5 text-slate-400" />
                {complaint.customerEmail}
              </div>
            )}
            {complaint.customerPhone && (
              <div className="flex items-center gap-2 text-xs text-slate-600">
                <Phone className="h-3.5 w-3.5 text-slate-400" />
                {complaint.customerPhone}
              </div>
            )}
            <div className="pt-2 border-t border-slate-100 text-xs text-slate-500 flex justify-between">
              <span>Category</span>
              <span className="font-medium text-slate-800">{complaint.category}</span>
            </div>
            <div className="text-xs text-slate-500 flex justify-between">
              <span>Channel</span>
              <span className="font-medium text-slate-800 capitalize">
                {complaint.channel?.replace('_', ' ')}
              </span>
            </div>
          </div>

          <div className="card p-5 space-y-3">
            <div className="flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-indigo-600" />
              <h3 className="text-sm font-semibold text-slate-900">
                Agent Assignment
              </h3>
            </div>
            <select
              className="input-field"
              value={selectedAgentId}
              onChange={(e) => setSelectedAgentId(e.target.value)}
            >
              <option value="">Select support agent...</option>
              {agents.map((a) => (
                <option key={a._id} value={a._id}>
                  {a.name} — {a.team} ({a.workload?.activeTickets ?? 0}/{a.maxActiveTickets})
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!selectedAgentId || saving}
              onClick={handleAssign}
              className="btn-secondary w-full"
            >
              Assign / Reassign Agent
            </button>
          </div>

          <div className="card p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-indigo-600" />
              <h3 className="text-sm font-semibold text-slate-900">
                SLA & Deadline Metrics
              </h3>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Created</span>
                <span className="font-medium text-slate-800">
                  {new Date(complaint.createdAt).toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 flex items-center gap-1">
                  <Calendar className="h-3 w-3" /> Deadline
                </span>
                <span className="font-medium text-slate-800">
                  {new Date(complaint.resolutionDeadline).toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">First Response</span>
                <span className="font-medium text-slate-800">
                  {complaint.sla?.responseTimeMinutes != null
                    ? formatMinutes(complaint.sla.responseTimeMinutes)
                    : 'Pending'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Resolution Time</span>
                <span className="font-medium text-slate-800">
                  {complaint.sla?.resolutionTimeHours != null
                    ? `${complaint.sla.resolutionTimeHours}h`
                    : 'In progress'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <ComplaintModal
        open={editOpen}
        complaint={complaint}
        agents={agents}
        onClose={() => setEditOpen(false)}
        onSaved={loadDetail}
      />

      <ConfirmDialog
        open={deleteOpen}
        title={`Delete ${complaint.ticketId}?`}
        message="This complaint and its audit timeline will be permanently deleted."
        confirmLabel="Delete Complaint"
        loading={saving}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
      />

      <ConfirmDialog
        open={closeConfirmOpen}
        title={`Close unresolved complaint ${complaint.ticketId}?`}
        message={`This complaint is currently "${complaint.status}". Are you sure you want to close it directly without marking it resolved first?`}
        confirmLabel="Confirm Close"
        variant="warning"
        loading={saving}
        onCancel={() => setCloseConfirmOpen(false)}
        onConfirm={() => applyStatusUpdate(true)}
      />
    </div>
  );
}

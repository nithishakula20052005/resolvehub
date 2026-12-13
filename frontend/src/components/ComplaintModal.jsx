import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { complaintsApi, extractErrorMessage } from '../services/api';

const CATEGORIES = [
  'Billing & Payment',
  'Order & Delivery',
  'Technical Issue',
  'Account & Access',
  'Product Quality',
  'Refund & Cancellation',
  'Other',
];

const PRIORITIES = ['critical', 'high', 'medium', 'low'];

const TEAMS = [
  'Finance Support',
  'Technical Support',
  'Billing & Refunds',
  'Order Operations',
  'Account Security',
  'General Support',
];

const CHANNELS = [
  { value: 'web_form', label: 'Web Form' },
  { value: 'email', label: 'Email' },
  { value: 'phone', label: 'Phone Call' },
  { value: 'chat', label: 'Live Chat' },
  { value: 'claude_mcp', label: 'Claude MCP' },
  { value: 'social', label: 'Social' },
];

const DEFAULT_SLA_BY_PRIORITY = {
  critical: 4,
  high: 24,
  medium: 48,
  low: 72,
};

export default function ComplaintModal({
  open,
  complaint = null,
  agents = [],
  onClose,
  onSaved,
}) {
  const isEditing = Boolean(complaint);

  const [form, setForm] = useState({
    customerName: '',
    customerEmail: '',
    customerPhone: '',
    title: '',
    description: '',
    category: 'Billing & Payment',
    priority: 'medium',
    channel: 'web_form',
    team: 'General Support',
    assignedAgent: '',
    deadlineHours: 48,
    tags: '',
    resolutionNotes: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (complaint) {
      const remainingHrs = complaint.resolutionDeadline
        ? Math.max(
            1,
            Math.round(
              (new Date(complaint.resolutionDeadline).getTime() -
                new Date(complaint.createdAt || Date.now()).getTime()) /
                3600000
            )
          )
        : DEFAULT_SLA_BY_PRIORITY[complaint.priority] || 48;

      setForm({
        customerName: complaint.customerName || '',
        customerEmail: complaint.customerEmail || '',
        customerPhone: complaint.customerPhone || '',
        title: complaint.title || '',
        description: complaint.description || '',
        category: complaint.category || 'Other',
        priority: complaint.priority || 'medium',
        channel: complaint.channel || 'web_form',
        team: complaint.team || 'General Support',
        assignedAgent: complaint.assignedAgent?._id || complaint.assignedAgent || '',
        deadlineHours: remainingHrs,
        tags: Array.isArray(complaint.tags) ? complaint.tags.join(', ') : '',
        resolutionNotes: complaint.resolutionNotes || '',
      });
    } else {
      setForm({
        customerName: '',
        customerEmail: '',
        customerPhone: '',
        title: '',
        description: '',
        category: 'Billing & Payment',
        priority: 'medium',
        channel: 'web_form',
        team: 'General Support',
        assignedAgent: '',
        deadlineHours: 48,
        tags: '',
        resolutionNotes: '',
      });
    }
  }, [open, complaint]);

  if (!open) return null;

  const handlePriorityChange = (newPriority) => {
    setForm((prev) => ({
      ...prev,
      priority: newPriority,
      deadlineHours: isEditing
        ? prev.deadlineHours
        : DEFAULT_SLA_BY_PRIORITY[newPriority] || 48,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    try {
      const tagsArray = form.tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      const payload = {
        customerName: form.customerName,
        customerEmail: form.customerEmail,
        customerPhone: form.customerPhone,
        title: form.title,
        description: form.description,
        category: form.category,
        priority: form.priority,
        channel: form.channel,
        team: form.team,
        deadlineHours: Number(form.deadlineHours) || 48,
        tags: tagsArray,
      };

      if (isEditing) {
        if (form.resolutionNotes !== undefined) {
          payload.resolutionNotes = form.resolutionNotes;
        }
        const res = await complaintsApi.update(complaint.ticketId || complaint._id, payload);
        if (
          form.assignedAgent &&
          form.assignedAgent !== (complaint.assignedAgent?._id || complaint.assignedAgent || '')
        ) {
          await complaintsApi.assign(complaint.ticketId || complaint._id, {
            agentId: form.assignedAgent,
            team: form.team,
          });
        }
        onSaved(res.data);
      } else {
        if (form.assignedAgent) {
          payload.assignedAgent = form.assignedAgent;
        }
        const res = await complaintsApi.create(payload);
        onSaved(res.data);
      }
      onClose();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
      <div className="my-8 w-full max-w-2xl rounded-2xl bg-white shadow-xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              {isEditing ? `Edit ${complaint.ticketId}` : 'Register New Complaint'}
            </h2>
            <p className="text-xs text-slate-500">
              {isEditing
                ? 'Update complaint details, SLA target, or team routing.'
                : 'Create a tracked complaint with automatic SLA deadline enforcement.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Customer Name *
              </label>
              <input
                required
                className="input-field"
                placeholder="e.g., Rahul Verma"
                value={form.customerName}
                onChange={(e) => setForm({ ...form, customerName: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Customer Email
              </label>
              <input
                type="email"
                className="input-field"
                placeholder="rahul@example.com"
                value={form.customerEmail}
                onChange={(e) => setForm({ ...form, customerEmail: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Phone
              </label>
              <input
                className="input-field"
                placeholder="+91-9876543210"
                value={form.customerPhone}
                onChange={(e) => setForm({ ...form, customerPhone: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Complaint Summary *
            </label>
            <input
              required
              className="input-field"
              placeholder="e.g., Payment deducted twice, order not placed"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Detailed Description *
            </label>
            <textarea
              required
              rows={3}
              className="input-field"
              placeholder="Provide full context, transaction IDs, error messages, or customer impact..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Category
              </label>
              <select
                className="input-field"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Priority
              </label>
              <select
                className="input-field capitalize"
                value={form.priority}
                onChange={(e) => handlePriorityChange(e.target.value)}
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p} className="capitalize">
                    {p.toUpperCase()}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Intake Channel
              </label>
              <select
                className="input-field"
                value={form.channel}
                onChange={(e) => setForm({ ...form, channel: e.target.value })}
              >
                {CHANNELS.map((ch) => (
                  <option key={ch.value} value={ch.value}>
                    {ch.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Support Team
              </label>
              <select
                className="input-field"
                value={form.team}
                onChange={(e) => setForm({ ...form, team: e.target.value })}
              >
                {TEAMS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Assign Agent
              </label>
              <select
                className="input-field"
                value={form.assignedAgent}
                onChange={(e) => setForm({ ...form, assignedAgent: e.target.value })}
              >
                <option value="">Unassigned</option>
                {agents.map((a) => (
                  <option key={a._id} value={a._id}>
                    {a.name} ({a.team})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                SLA Deadline (hours)
              </label>
              <input
                type="number"
                min="1"
                max="720"
                className="input-field"
                value={form.deadlineHours}
                onChange={(e) => setForm({ ...form, deadlineHours: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Tags (comma-separated)
            </label>
            <input
              className="input-field"
              placeholder="e.g., upi, double-charge, vip"
              value={form.tags}
              onChange={(e) => setForm({ ...form, tags: e.target.value })}
            />
          </div>

          {isEditing && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Resolution Notes
              </label>
              <textarea
                rows={2}
                className="input-field"
                placeholder="Document root cause and resolution steps..."
                value={form.resolutionNotes}
                onChange={(e) => setForm({ ...form, resolutionNotes: e.target.value })}
              />
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200">
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting
                ? 'Saving...'
                : isEditing
                  ? 'Save Changes'
                  : 'Create Complaint'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

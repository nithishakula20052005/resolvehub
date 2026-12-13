import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { agentsApi, extractErrorMessage } from '../services/api';

const TEAMS = [
  'Finance Support',
  'Technical Support',
  'Billing & Refunds',
  'Order Operations',
  'Account Security',
  'General Support',
];

const ROLES = [
  'Support Specialist',
  'Senior Specialist',
  'Team Lead',
  'Support Manager',
];

const STATUSES = ['available', 'busy', 'offline'];

export default function AgentModal({ open, agent = null, onClose, onSaved }) {
  const isEditing = Boolean(agent);
  const [form, setForm] = useState({
    name: '',
    email: '',
    team: 'Finance Support',
    role: 'Support Specialist',
    status: 'available',
    maxActiveTickets: 10,
    specialties: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (agent) {
      setForm({
        name: agent.name || '',
        email: agent.email || '',
        team: agent.team || 'General Support',
        role: agent.role || 'Support Specialist',
        status: agent.status || 'available',
        maxActiveTickets: agent.maxActiveTickets || 10,
        specialties: Array.isArray(agent.specialties)
          ? agent.specialties.join(', ')
          : '',
      });
    } else {
      setForm({
        name: '',
        email: '',
        team: 'Finance Support',
        role: 'Support Specialist',
        status: 'available',
        maxActiveTickets: 10,
        specialties: '',
      });
    }
  }, [open, agent]);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    try {
      const payload = {
        name: form.name,
        email: form.email,
        team: form.team,
        role: form.role,
        status: form.status,
        maxActiveTickets: Number(form.maxActiveTickets) || 10,
        specialties: form.specialties
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      };

      const res = isEditing
        ? await agentsApi.update(agent.agentCode || agent._id, payload)
        : await agentsApi.create(payload);

      onSaved(res.data);
      onClose();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              {isEditing ? `Edit ${agent.name}` : 'Add Support Agent'}
            </h2>
            <p className="text-xs text-slate-500">
              Configure team assignment, role, and active ticket capacity.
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

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Full Name *
              </label>
              <input
                required
                className="input-field"
                placeholder="e.g., Priya Sharma"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Work Email *
              </label>
              <input
                required
                type="email"
                className="input-field"
                placeholder="priya@resolvehub.io"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Support Team *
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
                Role
              </label>
              <select
                className="input-field"
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Availability Status
              </label>
              <select
                className="input-field capitalize"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s} className="capitalize">
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Max Active Tickets
              </label>
              <input
                type="number"
                min="1"
                max="100"
                className="input-field"
                value={form.maxActiveTickets}
                onChange={(e) =>
                  setForm({ ...form, maxActiveTickets: e.target.value })
                }
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Specialties (comma-separated)
            </label>
            <input
              className="input-field"
              placeholder="e.g., Double Charges, UPI Refunds, Escalations"
              value={form.specialties}
              onChange={(e) => setForm({ ...form, specialties: e.target.value })}
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-200">
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting
                ? 'Saving...'
                : isEditing
                  ? 'Save Agent'
                  : 'Register Agent'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

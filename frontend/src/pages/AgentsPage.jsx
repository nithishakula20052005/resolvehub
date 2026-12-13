import { useEffect, useState } from 'react';
import { Plus, Edit2, Trash2, Mail, Users, AlertCircle } from 'lucide-react';
import { agentsApi, extractErrorMessage } from '../services/api';
import AgentModal from '../components/AgentModal';
import ConfirmDialog from '../components/ConfirmDialog';

const STATUS_DOT = {
  available: 'bg-emerald-500',
  busy: 'bg-amber-500',
  offline: 'bg-slate-400',
};

export default function AgentsPage() {
  const [agents, setAgents] = useState([]);
  const [teamFilter, setTeamFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingAgent, setEditingAgent] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadAgents = async () => {
    setLoading(true);
    setError('');
    try {
      const params = teamFilter ? { team: teamFilter } : {};
      const res = await agentsApi.list(params);
      setAgents(res.data || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAgents();
  }, [teamFilter]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await agentsApi.remove(deleteTarget.agentCode || deleteTarget._id, true);
      setDeleteTarget(null);
      loadAgents();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const teams = Array.from(new Set(agents.map((a) => a.team)));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Support Agents & Team Workloads
          </h2>
          <p className="text-sm text-slate-500">
            Manage support specialists, team assignments, capacity, and SLA performance.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <select
            className="input-field w-auto"
            value={teamFilter}
            onChange={(e) => setTeamFilter(e.target.value)}
          >
            <option value="">All Teams</option>
            {teams.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => {
              setEditingAgent(null);
              setModalOpen(true);
            }}
            className="btn-primary"
          >
            <Plus className="h-4 w-4" />
            Add Agent
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="card p-8 text-center text-sm text-slate-500">
          Loading support agents...
        </div>
      ) : agents.length === 0 ? (
        <div className="card p-10 text-center space-y-3">
          <Users className="mx-auto h-10 w-10 text-slate-300" />
          <p className="text-sm text-slate-500">No support agents found.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {agents.map((agent) => {
            const w = agent.workload || {};
            const util = w.utilizationPercent ?? 0;
            return (
              <div key={agent._id} className="card p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`h-2.5 w-2.5 rounded-full ${
                            STATUS_DOT[agent.status] || STATUS_DOT.available
                          }`}
                        />
                        <h3 className="text-base font-semibold text-slate-900">
                          {agent.name}
                        </h3>
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-600">
                          {agent.agentCode}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs font-medium text-indigo-600">
                        {agent.team} · {agent.role}
                      </p>
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                        <Mail className="h-3.5 w-3.5" />
                        {agent.email}
                      </p>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingAgent(agent);
                          setModalOpen(true);
                        }}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(agent)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Workload Bar */}
                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-medium text-slate-600">
                        Active Workload
                      </span>
                      <span className="font-semibold text-slate-800">
                        {w.activeTickets ?? 0} / {agent.maxActiveTickets} tickets ({util}%)
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          util >= 90
                            ? 'bg-rose-500'
                            : util >= 70
                              ? 'bg-amber-500'
                              : 'bg-indigo-600'
                        }`}
                        style={{ width: `${util}%` }}
                      />
                    </div>
                  </div>

                  {/* Metrics Grid */}
                  <div className="mt-4 grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-3 text-center">
                    <div>
                      <div className="text-base font-bold text-slate-900">
                        {w.resolvedTickets ?? 0}
                      </div>
                      <div className="text-[11px] text-slate-500">Resolved</div>
                    </div>
                    <div>
                      <div className="text-base font-bold text-emerald-600">
                        {w.slaComplianceRate ?? 100}%
                      </div>
                      <div className="text-[11px] text-slate-500">SLA Met</div>
                    </div>
                    <div>
                      <div
                        className={`text-base font-bold ${
                          (w.overdueTickets ?? 0) > 0
                            ? 'text-rose-600'
                            : 'text-slate-900'
                        }`}
                      >
                        {w.overdueTickets ?? 0}
                      </div>
                      <div className="text-[11px] text-slate-500">Overdue</div>
                    </div>
                  </div>
                </div>

                {agent.specialties?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100">
                    {agent.specialties.map((spec) => (
                      <span
                        key={spec}
                        className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700"
                      >
                        {spec}
                      </span>
                    ))}
                  </div>
                )}

                {(w.overdueTickets ?? 0) > 0 && (
                  <div className="flex items-center gap-1.5 text-xs text-rose-600 font-medium">
                    <AlertCircle className="h-3.5 w-3.5" />
                    {w.overdueTickets} overdue ticket{w.overdueTickets > 1 ? 's' : ''} require attention
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <AgentModal
        open={modalOpen}
        agent={editingAgent}
        onClose={() => setModalOpen(false)}
        onSaved={loadAgents}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Remove agent ${deleteTarget?.name}?`}
        message="Any active complaints currently assigned to this agent will be moved back to Unassigned."
        confirmLabel="Remove Agent"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}

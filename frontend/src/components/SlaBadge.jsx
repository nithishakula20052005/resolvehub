import { Clock, AlertTriangle, CheckCircle2 } from 'lucide-react';

export function formatMinutes(totalMinutes) {
  if (totalMinutes == null) return '';
  const mins = Math.abs(Math.round(totalMinutes));
  const days = Math.floor(mins / 1440);
  const hours = Math.floor((mins % 1440) / 60);
  const rem = mins % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${rem}m`;
  return `${rem}m`;
}

export default function SlaBadge({ sla, compact = false }) {
  if (!sla) return null;

  const { slaStatus, remainingMinutes, overdueMinutes } = sla;

  if (slaStatus === 'breached') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-700">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
        {compact
          ? 'Overdue'
          : overdueMinutes > 0
            ? `${formatMinutes(overdueMinutes)} overdue`
            : 'SLA Breached'}
      </span>
    );
  }

  if (slaStatus === 'at_risk') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700">
        <Clock className="h-3.5 w-3.5 shrink-0" />
        {compact ? 'At Risk' : `${formatMinutes(remainingMinutes)} left`}
      </span>
    );
  }

  if (slaStatus === 'met') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
        SLA Met
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-teal-200 bg-teal-50 px-2 py-0.5 text-xs font-medium text-teal-700">
      <Clock className="h-3.5 w-3.5 shrink-0" />
      {compact ? 'On Track' : `${formatMinutes(remainingMinutes)} left`}
    </span>
  );
}

import { AlertOctagon, ArrowUp, Minus, ArrowDown } from 'lucide-react';

const PRIORITY_STYLES = {
  critical: {
    bg: 'bg-rose-50 text-rose-700 border-rose-200',
    icon: AlertOctagon,
    label: 'Critical',
  },
  high: {
    bg: 'bg-amber-50 text-amber-700 border-amber-200',
    icon: ArrowUp,
    label: 'High',
  },
  medium: {
    bg: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    icon: Minus,
    label: 'Medium',
  },
  low: {
    bg: 'bg-slate-100 text-slate-600 border-slate-200',
    icon: ArrowDown,
    label: 'Low',
  },
};

export default function PriorityBadge({ priority = 'medium' }) {
  const cfg = PRIORITY_STYLES[priority] || PRIORITY_STYLES.medium;
  const Icon = cfg.icon;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cfg.bg}`}
    >
      <Icon className="h-3 w-3" />
      {cfg.label}
    </span>
  );
}

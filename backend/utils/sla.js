export const DEFAULT_SLA_HOURS = {
  critical: 4,
  high: 24,
  medium: 48,
  low: 72,
};

export function computeResolutionDeadline({
  priority = 'medium',
  deadlineHours,
  resolutionDeadline,
  fromDate = new Date(),
}) {
  if (resolutionDeadline) {
    const parsed = new Date(resolutionDeadline);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }

  const base = new Date(fromDate);
  const hours =
    typeof deadlineHours === 'number' && deadlineHours > 0
      ? deadlineHours
      : DEFAULT_SLA_HOURS[priority] ?? DEFAULT_SLA_HOURS.medium;

  return new Date(base.getTime() + hours * 60 * 60 * 1000);
}

export function computeSlaMeta(complaint, now = new Date()) {
  const deadline = complaint.resolutionDeadline
    ? new Date(complaint.resolutionDeadline)
    : computeResolutionDeadline({
        priority: complaint.priority,
        fromDate: complaint.createdAt || now,
      });

  const created = complaint.createdAt ? new Date(complaint.createdAt) : now;
  const isTerminal =
    complaint.status === 'resolved' || complaint.status === 'closed';

  const responseTimeMinutes = complaint.firstResponseAt
    ? Math.max(
        0,
        Math.round(
          (new Date(complaint.firstResponseAt).getTime() - created.getTime()) /
            60000
        )
      )
    : null;

  const resolvedTimestamp = complaint.resolvedAt
    ? new Date(complaint.resolvedAt)
    : isTerminal && complaint.updatedAt
      ? new Date(complaint.updatedAt)
      : null;

  const resolutionTimeHours = resolvedTimestamp
    ? Number(
        Math.max(
          0,
          (resolvedTimestamp.getTime() - created.getTime()) / 3600000
        ).toFixed(2)
      )
    : null;

  if (isTerminal) {
    const comparisonTime = resolvedTimestamp || now;
    const diffMs = deadline.getTime() - comparisonTime.getTime();
    const isOverdue = diffMs < 0;
    return {
      slaStatus: isOverdue ? 'breached' : 'met',
      isOverdue,
      remainingMinutes: isOverdue ? 0 : Math.round(diffMs / 60000),
      overdueMinutes: isOverdue ? Math.abs(Math.round(diffMs / 60000)) : 0,
      responseTimeMinutes,
      resolutionTimeHours,
      deadline: deadline.toISOString(),
    };
  }

  const remainingMs = deadline.getTime() - now.getTime();
  const remainingMinutes = Math.round(remainingMs / 60000);
  const totalWindowMs = Math.max(
    60000,
    deadline.getTime() - created.getTime()
  );
  const atRiskThresholdMs = Math.min(4 * 60 * 60 * 1000, totalWindowMs * 0.25);

  if (remainingMs < 0) {
    return {
      slaStatus: 'breached',
      isOverdue: true,
      remainingMinutes: 0,
      overdueMinutes: Math.abs(remainingMinutes),
      responseTimeMinutes,
      resolutionTimeHours: null,
      deadline: deadline.toISOString(),
    };
  }

  if (remainingMs <= atRiskThresholdMs) {
    return {
      slaStatus: 'at_risk',
      isOverdue: false,
      remainingMinutes,
      overdueMinutes: 0,
      responseTimeMinutes,
      resolutionTimeHours: null,
      deadline: deadline.toISOString(),
    };
  }

  return {
    slaStatus: 'on_track',
    isOverdue: false,
    remainingMinutes,
    overdueMinutes: 0,
    responseTimeMinutes,
    resolutionTimeHours: null,
    deadline: deadline.toISOString(),
  };
}

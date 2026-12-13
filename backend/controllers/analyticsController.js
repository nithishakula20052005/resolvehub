import Complaint, {
  VALID_CATEGORIES,
  VALID_PRIORITIES,
  VALID_STATUSES,
} from '../models/Complaint.js';
import Agent from '../models/Agent.js';
import { computeSlaMeta } from '../utils/sla.js';

export async function getAnalytics(req, res, next) {
  try {
    const days = Math.min(90, Math.max(7, Number.parseInt(req.query.days, 10) || 14));
    const [complaints, agents] = await Promise.all([
      Complaint.find({}).lean(),
      Agent.find({}).lean(),
    ]);

    const now = new Date();
    const priorityCounts = Object.fromEntries(VALID_PRIORITIES.map((p) => [p, 0]));
    const statusCounts = Object.fromEntries(VALID_STATUSES.map((s) => [s, 0]));
    const categoryCounts = Object.fromEntries(VALID_CATEGORIES.map((c) => [c, 0]));
    const teamMap = new Map();

    let overdueComplaints = 0;
    let atRiskComplaints = 0;
    let slaEvaluated = 0;
    let slaMet = 0;
    let totalResolutionHours = 0;
    let resolvedWithHours = 0;
    let totalResponseMinutes = 0;
    let respondedCount = 0;

    const agentStats = new Map(
      agents.map((a) => [
        String(a._id),
        {
          id: String(a._id),
          agentCode: a.agentCode,
          name: a.name,
          team: a.team,
          status: a.status,
          maxActiveTickets: a.maxActiveTickets,
          activeTickets: 0,
          resolvedTickets: 0,
          overdueTickets: 0,
          slaMet: 0,
          slaTotal: 0,
          resolutionHoursSum: 0,
          resolutionCount: 0,
        },
      ])
    );

    // Prepare trend buckets for the last N days
    const trendBuckets = [];
    const trendMap = new Map();
    for (let i = days - 1; i >= 0; i -= 1) {
      const d = new Date(now);
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - i);
      const isoKey = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      });
      const entry = { date: isoKey, label, created: 0, resolved: 0 };
      trendBuckets.push(entry);
      trendMap.set(isoKey, entry);
    }

    for (const c of complaints) {
      const sla = computeSlaMeta(c, now);
      const isTerminal = c.status === 'resolved' || c.status === 'closed';

      if (priorityCounts[c.priority] !== undefined) priorityCounts[c.priority] += 1;
      if (statusCounts[c.status] !== undefined) statusCounts[c.status] += 1;
      if (categoryCounts[c.category] !== undefined) categoryCounts[c.category] += 1;

      const teamName = c.team || 'General Support';
      if (!teamMap.has(teamName)) {
        teamMap.set(teamName, {
          team: teamName,
          total: 0,
          active: 0,
          resolved: 0,
          overdue: 0,
        });
      }
      const teamEntry = teamMap.get(teamName);
      teamEntry.total += 1;
      if (isTerminal) teamEntry.resolved += 1;
      else teamEntry.active += 1;

      if (!isTerminal && sla.isOverdue) {
        overdueComplaints += 1;
        teamEntry.overdue += 1;
      } else if (!isTerminal && sla.slaStatus === 'at_risk') {
        atRiskComplaints += 1;
      }

      if (isTerminal) {
        slaEvaluated += 1;
        if (!sla.isOverdue) slaMet += 1;
        if (sla.resolutionTimeHours !== null) {
          totalResolutionHours += sla.resolutionTimeHours;
          resolvedWithHours += 1;
        }
      }

      if (sla.responseTimeMinutes !== null) {
        totalResponseMinutes += sla.responseTimeMinutes;
        respondedCount += 1;
      }

      if (c.assignedAgent) {
        const stat = agentStats.get(String(c.assignedAgent));
        if (stat) {
          if (isTerminal) {
            stat.resolvedTickets += 1;
            stat.slaTotal += 1;
            if (!sla.isOverdue) stat.slaMet += 1;
            if (sla.resolutionTimeHours !== null) {
              stat.resolutionHoursSum += sla.resolutionTimeHours;
              stat.resolutionCount += 1;
            }
          } else {
            stat.activeTickets += 1;
            if (sla.isOverdue) stat.overdueTickets += 1;
          }
        }
      }

      if (c.createdAt) {
        const createdKey = new Date(c.createdAt).toISOString().slice(0, 10);
        if (trendMap.has(createdKey)) {
          trendMap.get(createdKey).created += 1;
        }
      }
      if (c.resolvedAt) {
        const resolvedKey = new Date(c.resolvedAt).toISOString().slice(0, 10);
        if (trendMap.has(resolvedKey)) {
          trendMap.get(resolvedKey).resolved += 1;
        }
      }
    }

    const totalComplaints = complaints.length;
    const resolvedComplaints =
      statusCounts.resolved + statusCounts.closed;
    const activeComplaints =
      statusCounts.open +
      statusCounts.in_progress +
      statusCounts.pending_customer;

    const overview = {
      totalComplaints,
      openComplaints: statusCounts.open,
      inProgressComplaints: statusCounts.in_progress,
      pendingCustomerComplaints: statusCounts.pending_customer,
      resolvedComplaints,
      closedComplaints: statusCounts.closed,
      activeComplaints,
      overdueComplaints,
      atRiskComplaints,
      totalAgents: agents.length,
      availableAgents: agents.filter((a) => a.status === 'available').length,
      resolutionRate:
        totalComplaints > 0
          ? Number(((resolvedComplaints / totalComplaints) * 100).toFixed(1))
          : 0,
      slaComplianceRate:
        slaEvaluated > 0
          ? Number(((slaMet / slaEvaluated) * 100).toFixed(1))
          : 100,
      avgResolutionTimeHours:
        resolvedWithHours > 0
          ? Number((totalResolutionHours / resolvedWithHours).toFixed(1))
          : 0,
      avgResponseTimeMinutes:
        respondedCount > 0
          ? Math.round(totalResponseMinutes / respondedCount)
          : 0,
    };

    const priorityDistribution = VALID_PRIORITIES.map((priority) => ({
      priority,
      label: priority.charAt(0).toUpperCase() + priority.slice(1),
      count: priorityCounts[priority],
    }));

    const statusDistribution = VALID_STATUSES.map((status) => ({
      status,
      label: status.replace(/_/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase()),
      count: statusCounts[status],
    }));

    const categoryDistribution = Object.entries(categoryCounts)
      .map(([category, count]) => ({ category, count }))
      .filter((item) => item.count > 0);

    const teamDistribution = Array.from(teamMap.values()).sort(
      (a, b) => b.total - a.total
    );

    const agentPerformance = Array.from(agentStats.values()).map((s) => ({
      id: s.id,
      agentCode: s.agentCode,
      name: s.name,
      team: s.team,
      status: s.status,
      activeTickets: s.activeTickets,
      maxActiveTickets: s.maxActiveTickets,
      resolvedTickets: s.resolvedTickets,
      overdueTickets: s.overdueTickets,
      slaComplianceRate:
        s.slaTotal > 0 ? Math.round((s.slaMet / s.slaTotal) * 100) : 100,
      avgResolutionTimeHours:
        s.resolutionCount > 0
          ? Number((s.resolutionHoursSum / s.resolutionCount).toFixed(1))
          : 0,
    }));

    res.json({
      success: true,
      data: {
        overview,
        priorityDistribution,
        statusDistribution,
        categoryDistribution,
        teamDistribution,
        trends: trendBuckets,
        agentPerformance,
      },
    });
  } catch (err) {
    next(err);
  }
}

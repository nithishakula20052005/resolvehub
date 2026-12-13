import mongoose from 'mongoose';
import Agent, {
  VALID_AGENT_ROLES,
  VALID_AGENT_STATUSES,
} from '../models/Agent.js';
import Complaint from '../models/Complaint.js';
import { AppError } from '../middleware/errorHandler.js';
import { computeSlaMeta } from '../utils/sla.js';
import { z } from 'zod';

export const createAgentSchema = z.object({
  name: z.string().trim().min(2, 'Agent name must be at least 2 characters').max(100),
  email: z.string().trim().email('Valid email is required'),
  team: z.string().trim().min(2, 'Team is required').max(80),
  role: z.enum(VALID_AGENT_ROLES).optional(),
  status: z.enum(VALID_AGENT_STATUSES).optional(),
  maxActiveTickets: z.coerce.number().int().min(1).max(100).optional(),
  specialties: z.array(z.string().trim()).optional(),
});

export const updateAgentSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  email: z.string().trim().email().optional(),
  team: z.string().trim().min(2).max(80).optional(),
  role: z.enum(VALID_AGENT_ROLES).optional(),
  status: z.enum(VALID_AGENT_STATUSES).optional(),
  maxActiveTickets: z.coerce.number().int().min(1).max(100).optional(),
  specialties: z.array(z.string().trim()).optional(),
});

async function findAgentByIdentifier(identifier) {
  if (!identifier) return null;
  if (mongoose.isValidObjectId(identifier)) {
    const byId = await Agent.findById(identifier);
    if (byId) return byId;
  }
  return Agent.findOne({ agentCode: String(identifier).trim().toUpperCase() });
}

function buildAgentWorkloadStats(agent, complaints, now) {
  const activeStatuses = new Set(['open', 'in_progress', 'pending_customer']);
  let openTickets = 0;
  let inProgressTickets = 0;
  let pendingTickets = 0;
  let resolvedTickets = 0;
  let overdueTickets = 0;
  let slaMetCount = 0;
  let slaEvaluatedCount = 0;
  let resolutionHoursTotal = 0;
  let resolutionCount = 0;

  for (const c of complaints) {
    const sla = computeSlaMeta(c, now);
    if (c.status === 'open') openTickets += 1;
    else if (c.status === 'in_progress') inProgressTickets += 1;
    else if (c.status === 'pending_customer') pendingTickets += 1;
    else if (c.status === 'resolved' || c.status === 'closed') resolvedTickets += 1;

    if (activeStatuses.has(c.status) && sla.isOverdue) {
      overdueTickets += 1;
    }

    if (c.status === 'resolved' || c.status === 'closed') {
      slaEvaluatedCount += 1;
      if (!sla.isOverdue) slaMetCount += 1;
      if (sla.resolutionTimeHours !== null) {
        resolutionHoursTotal += sla.resolutionTimeHours;
        resolutionCount += 1;
      }
    }
  }

  const activeTickets = openTickets + inProgressTickets + pendingTickets;
  const utilizationPercent = Math.min(
    100,
    Math.round((activeTickets / Math.max(1, agent.maxActiveTickets)) * 100)
  );
  const slaComplianceRate =
    slaEvaluatedCount > 0
      ? Math.round((slaMetCount / slaEvaluatedCount) * 100)
      : 100;
  const avgResolutionTimeHours =
    resolutionCount > 0
      ? Number((resolutionHoursTotal / resolutionCount).toFixed(1))
      : null;

  return {
    activeTickets,
    openTickets,
    inProgressTickets,
    pendingTickets,
    resolvedTickets,
    overdueTickets,
    utilizationPercent,
    slaComplianceRate,
    avgResolutionTimeHours,
  };
}

export async function listAgents(req, res, next) {
  try {
    const { team, status, search } = req.query;
    const filter = {};
    if (team) filter.team = { $regex: new RegExp(team.trim(), 'i') };
    if (status) filter.status = status;
    if (search && search.trim()) {
      const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: regex }, { email: regex }, { team: regex }, { agentCode: regex }];
    }

    const [agents, complaints] = await Promise.all([
      Agent.find(filter).sort({ createdAt: 1 }).lean(),
      Complaint.find({ assignedAgent: { $ne: null } }).lean(),
    ]);

    const byAgent = new Map();
    for (const c of complaints) {
      const key = String(c.assignedAgent);
      if (!byAgent.has(key)) byAgent.set(key, []);
      byAgent.get(key).push(c);
    }

    const now = new Date();
    const data = agents.map((agent) => ({
      ...agent,
      workload: buildAgentWorkloadStats(agent, byAgent.get(String(agent._id)) || [], now),
    }));

    res.json({
      success: true,
      data,
    });
  } catch (err) {
    next(err);
  }
}

export async function getAgentById(req, res, next) {
  try {
    const agent = await findAgentByIdentifier(req.params.id);
    if (!agent) {
      throw new AppError(`Agent "${req.params.id}" not found`, 404);
    }

    const complaints = await Complaint.find({ assignedAgent: agent._id })
      .sort({ createdAt: -1 })
      .lean();
    const now = new Date();
    const agentObj = agent.toObject();
    agentObj.workload = buildAgentWorkloadStats(agentObj, complaints, now);
    agentObj.complaints = complaints.map((c) => ({
      ...c,
      sla: computeSlaMeta(c, now),
    }));

    res.json({
      success: true,
      data: agentObj,
    });
  } catch (err) {
    next(err);
  }
}

export async function createAgent(req, res, next) {
  try {
    const body = req.validatedBody;
    const existing = await Agent.findOne({ email: body.email.toLowerCase() });
    if (existing) {
      throw new AppError(`An agent with email "${body.email}" already exists`, 409);
    }

    const agent = await Agent.create({
      name: body.name,
      email: body.email,
      team: body.team,
      role: body.role || 'Support Specialist',
      status: body.status || 'available',
      maxActiveTickets: body.maxActiveTickets || 10,
      specialties: body.specialties || [],
    });

    const data = agent.toObject();
    data.workload = buildAgentWorkloadStats(data, [], new Date());

    res.status(201).json({
      success: true,
      message: `Agent ${agent.name} (${agent.agentCode}) registered`,
      data,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateAgent(req, res, next) {
  try {
    const agent = await findAgentByIdentifier(req.params.id);
    if (!agent) {
      throw new AppError(`Agent "${req.params.id}" not found`, 404);
    }

    const body = req.validatedBody;
    for (const field of [
      'name',
      'email',
      'team',
      'role',
      'status',
      'maxActiveTickets',
      'specialties',
    ]) {
      if (body[field] !== undefined) {
        agent[field] = body[field];
      }
    }

    await agent.save();
    const complaints = await Complaint.find({ assignedAgent: agent._id }).lean();
    const data = agent.toObject();
    data.workload = buildAgentWorkloadStats(data, complaints, new Date());

    res.json({
      success: true,
      message: `Agent ${agent.name} updated`,
      data,
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteAgent(req, res, next) {
  try {
    const confirmed =
      req.query.confirm === 'true' || req.body?.confirm === true;
    if (!confirmed) {
      return res.status(409).json({
        success: false,
        requiresConfirmation: true,
        error: 'Deleting an agent requires confirmation (?confirm=true).',
      });
    }

    const agent = await findAgentByIdentifier(req.params.id);
    if (!agent) {
      throw new AppError(`Agent "${req.params.id}" not found`, 404);
    }

    await Complaint.updateMany(
      { assignedAgent: agent._id, status: { $in: ['open', 'in_progress', 'pending_customer'] } },
      {
        $set: { assignedAgent: null },
        $push: {
          activityLog: {
            action: 'agent_unassigned',
            actor: 'System',
            note: `Unassigned because agent ${agent.name} was removed`,
          },
        },
      }
    );

    const agentName = agent.name;
    await agent.deleteOne();

    res.json({
      success: true,
      message: `Agent ${agentName} removed and active tickets unassigned`,
    });
  } catch (err) {
    next(err);
  }
}

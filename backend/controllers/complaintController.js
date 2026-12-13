import mongoose from 'mongoose';
import Complaint, {
  VALID_CATEGORIES,
  VALID_CHANNELS,
  VALID_PRIORITIES,
  VALID_STATUSES,
} from '../models/Complaint.js';
import Agent from '../models/Agent.js';
import { AppError } from '../middleware/errorHandler.js';
import { computeResolutionDeadline, computeSlaMeta } from '../utils/sla.js';
import { z } from 'zod';

export const createComplaintSchema = z.object({
  customerName: z.string().trim().min(2, 'Customer name must be at least 2 characters'),
  customerEmail: z.string().trim().email('Invalid customer email').or(z.literal('')).optional(),
  customerPhone: z.string().trim().max(30).optional(),
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(200),
  description: z.string().trim().min(5, 'Description must be at least 5 characters').max(5000),
  category: z.enum(VALID_CATEGORIES).optional(),
  priority: z.enum(VALID_PRIORITIES).optional(),
  status: z.enum(VALID_STATUSES).optional(),
  channel: z.enum(VALID_CHANNELS).optional(),
  team: z.string().trim().min(2).max(80).optional(),
  assignedAgent: z.string().trim().nullable().optional(),
  agentName: z.string().trim().optional(),
  deadlineHours: z.coerce.number().positive().max(720).optional(),
  resolutionDeadline: z.string().datetime().optional(),
  tags: z.array(z.string().trim()).optional(),
  actor: z.string().trim().optional(),
});

export const updateComplaintSchema = z.object({
  customerName: z.string().trim().min(2).optional(),
  customerEmail: z.string().trim().email().or(z.literal('')).optional(),
  customerPhone: z.string().trim().max(30).optional(),
  title: z.string().trim().min(3).max(200).optional(),
  description: z.string().trim().min(5).max(5000).optional(),
  category: z.enum(VALID_CATEGORIES).optional(),
  priority: z.enum(VALID_PRIORITIES).optional(),
  channel: z.enum(VALID_CHANNELS).optional(),
  team: z.string().trim().min(2).max(80).optional(),
  deadlineHours: z.coerce.number().positive().max(720).optional(),
  resolutionDeadline: z.string().datetime().optional(),
  resolutionNotes: z.string().trim().max(3000).optional(),
  tags: z.array(z.string().trim()).optional(),
  actor: z.string().trim().optional(),
});

export const assignComplaintSchema = z.object({
  agentId: z.string().trim().optional(),
  agentName: z.string().trim().optional(),
  team: z.string().trim().min(2).max(80).optional(),
  autoStart: z.boolean().optional(),
  actor: z.string().trim().optional(),
  note: z.string().trim().max(500).optional(),
});

export const updateStatusSchema = z.object({
  status: z.enum(VALID_STATUSES),
  resolutionNotes: z.string().trim().max(3000).optional(),
  actor: z.string().trim().optional(),
  note: z.string().trim().max(500).optional(),
  confirm: z.boolean().optional(),
});

export async function findComplaintByIdentifier(identifier) {
  if (!identifier) return null;
  if (mongoose.isValidObjectId(identifier)) {
    const byId = await Complaint.findById(identifier).populate('assignedAgent');
    if (byId) return byId;
  }
  return Complaint.findOne({
    ticketId: String(identifier).trim().toUpperCase(),
  }).populate('assignedAgent');
}

export async function resolveAgentReference({ agentId, agentName }) {
  if (agentId) {
    if (mongoose.isValidObjectId(agentId)) {
      const byId = await Agent.findById(agentId);
      if (byId) return byId;
    }
    const byCode = await Agent.findOne({
      agentCode: agentId.trim().toUpperCase(),
    });
    if (byCode) return byCode;

    // Fallback: allow passing agent name in agentId
    const escapedId = agentId.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const byNameFallback = await Agent.findOne({
      name: { $regex: new RegExp(`^${escapedId}$`, 'i') },
    });
    if (byNameFallback) return byNameFallback;
  }

  if (agentName) {
    const escaped = agentName.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const byName = await Agent.findOne({
      name: { $regex: new RegExp(`^${escaped}$`, 'i') },
    });
    if (byName) return byName;
  }

  return null;
}

export async function listComplaints(req, res, next) {
  try {
    const {
      status,
      priority,
      category,
      team,
      assignedAgent,
      slaStatus,
      overdueOnly,
      search,
      page = 1,
      limit = 50,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = req.query;

    const filter = {};
    if (status) filter.status = status;
    if (priority) filter.priority = priority;
    if (category) filter.category = category;
    if (team) filter.team = { $regex: new RegExp(team.trim(), 'i') };
    if (assignedAgent === 'unassigned') {
      filter.assignedAgent = null;
    } else if (assignedAgent && mongoose.isValidObjectId(assignedAgent)) {
      filter.assignedAgent = assignedAgent;
    }

    if (search && search.trim()) {
      const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { ticketId: regex },
        { customerName: regex },
        { customerEmail: regex },
        { title: regex },
        { description: regex },
        { team: regex },
      ];
    }

    const allowedSortFields = new Set([
      'createdAt',
      'updatedAt',
      'resolutionDeadline',
      'priority',
      'status',
      'ticketId',
    ]);
    const sortField = allowedSortFields.has(sortBy) ? sortBy : 'createdAt';
    const sortDir = sortOrder === 'asc' ? 1 : -1;

    const allMatched = await Complaint.find(filter)
      .populate('assignedAgent')
      .sort({ [sortField]: sortDir });

    const now = new Date();
    const enriched = allMatched.map((doc) => {
      const obj = doc.toObject({ virtuals: true });
      obj.sla = computeSlaMeta(doc, now);
      return obj;
    });

    const filteredBySla = enriched.filter((item) => {
      if (overdueOnly === 'true' || overdueOnly === true) {
        return item.sla.isOverdue;
      }
      if (slaStatus) {
        return item.sla.slaStatus === slaStatus;
      }
      return true;
    });

    const pageNum = Math.max(1, Number.parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 50));
    const total = filteredBySla.length;
    const start = (pageNum - 1) * limitNum;
    const complaints = filteredBySla.slice(start, start + limitNum);

    res.json({
      success: true,
      data: complaints,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.max(1, Math.ceil(total / limitNum)),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getComplaintById(req, res, next) {
  try {
    const complaint = await findComplaintByIdentifier(req.params.id);
    if (!complaint) {
      throw new AppError(`Complaint "${req.params.id}" not found`, 404);
    }

    const data = complaint.toObject({ virtuals: true });
    data.sla = computeSlaMeta(complaint);

    res.json({
      success: true,
      data,
    });
  } catch (err) {
    next(err);
  }
}

export async function createComplaint(req, res, next) {
  try {
    const body = req.validatedBody;
    const priority = body.priority || 'medium';
    const resolutionDeadline = computeResolutionDeadline({
      priority,
      deadlineHours: body.deadlineHours,
      resolutionDeadline: body.resolutionDeadline,
    });

    let agentDoc = null;
    if (body.assignedAgent || body.agentName) {
      agentDoc = await resolveAgentReference({
        agentId: body.assignedAgent,
        agentName: body.agentName,
      });
      if (!agentDoc) {
        throw new AppError(
          `Requested support agent "${body.assignedAgent || body.agentName}" was not found`,
          404
        );
      }
    }

    const actor = body.actor || (body.channel === 'claude_mcp' ? 'Claude AI (MCP)' : 'Support Desk');
    const team = body.team || agentDoc?.team || 'General Support';

    const complaint = await Complaint.create({
      customerName: body.customerName,
      customerEmail: body.customerEmail || '',
      customerPhone: body.customerPhone || '',
      title: body.title,
      description: body.description,
      category: body.category || 'Other',
      priority,
      status: body.status || 'open',
      channel: body.channel || 'web_form',
      team,
      assignedAgent: agentDoc?._id || null,
      resolutionDeadline,
      firstResponseAt: agentDoc ? new Date() : null,
      tags: body.tags || [],
      activityLog: [
        {
          action: 'complaint_created',
          actor,
          note: agentDoc
            ? `Created with ${priority} priority for ${team} and assigned to ${agentDoc.name}`
            : `Created with ${priority} priority for ${team}`,
        },
      ],
    });

    await complaint.populate('assignedAgent');
    const data = complaint.toObject({ virtuals: true });
    data.sla = computeSlaMeta(complaint);

    res.status(201).json({
      success: true,
      message: `Complaint ${complaint.ticketId} created successfully`,
      data,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateComplaint(req, res, next) {
  try {
    const complaint = await findComplaintByIdentifier(req.params.id);
    if (!complaint) {
      throw new AppError(`Complaint "${req.params.id}" not found`, 404);
    }

    const body = req.validatedBody;
    const actor = body.actor || 'Support Manager';
    const changes = [];

    const updatableFields = [
      'customerName',
      'customerEmail',
      'customerPhone',
      'title',
      'description',
      'category',
      'priority',
      'channel',
      'team',
      'resolutionNotes',
      'tags',
    ];

    for (const field of updatableFields) {
      if (body[field] !== undefined && body[field] !== complaint[field]) {
        changes.push(`${field} updated`);
        complaint[field] = body[field];
      }
    }

    if (body.deadlineHours || body.resolutionDeadline) {
      complaint.resolutionDeadline = computeResolutionDeadline({
        priority: complaint.priority,
        deadlineHours: body.deadlineHours,
        resolutionDeadline: body.resolutionDeadline,
        fromDate: complaint.createdAt || new Date(),
      });
      changes.push('resolutionDeadline updated');
    }

    complaint.activityLog.push({
      action: 'complaint_updated',
      actor,
      note: changes.length > 0 ? changes.join(', ') : 'Complaint details saved',
    });

    await complaint.save();
    await complaint.populate('assignedAgent');
    const data = complaint.toObject({ virtuals: true });
    data.sla = computeSlaMeta(complaint);

    res.json({
      success: true,
      message: `Complaint ${complaint.ticketId} updated`,
      data,
    });
  } catch (err) {
    next(err);
  }
}

export async function assignComplaint(req, res, next) {
  try {
    const complaint = await findComplaintByIdentifier(req.params.id);
    if (!complaint) {
      throw new AppError(`Complaint "${req.params.id}" not found`, 404);
    }

    const body = req.validatedBody;
    if (!body.agentId && !body.agentName) {
      throw new AppError('Either agentId or agentName is required to assign a complaint', 400);
    }

    const agent = await resolveAgentReference({
      agentId: body.agentId,
      agentName: body.agentName,
    });
    if (!agent) {
      throw new AppError(
        `Agent "${body.agentId || body.agentName}" not found`,
        404
      );
    }

    const activeCount = await Complaint.countDocuments({
      assignedAgent: agent._id,
      status: { $in: ['open', 'in_progress', 'pending_customer'] },
    });

    complaint.assignedAgent = agent._id;
    complaint.team = body.team || agent.team;
    if (!complaint.firstResponseAt) {
      complaint.firstResponseAt = new Date();
    }
    if (body.autoStart !== false && complaint.status === 'open') {
      complaint.status = 'in_progress';
    }

    const actor = body.actor || 'Support Manager';
    complaint.activityLog.push({
      action: 'agent_assigned',
      actor,
      note: body.note || `Assigned to ${agent.name} (${agent.team})`,
    });

    await complaint.save();
    await complaint.populate('assignedAgent');
    const data = complaint.toObject({ virtuals: true });
    data.sla = computeSlaMeta(complaint);

    const workloadWarning =
      activeCount >= agent.maxActiveTickets
        ? `${agent.name} is at or above capacity (${activeCount}/${agent.maxActiveTickets} active tickets).`
        : null;

    res.json({
      success: true,
      message: `Complaint ${complaint.ticketId} assigned to ${agent.name}`,
      workloadWarning,
      data,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateComplaintStatus(req, res, next) {
  try {
    const complaint = await findComplaintByIdentifier(req.params.id);
    if (!complaint) {
      throw new AppError(`Complaint "${req.params.id}" not found`, 404);
    }

    const { status, resolutionNotes, actor = 'Support Agent', note, confirm } =
      req.validatedBody;

    // Require explicit confirmation when closing an unresolved ticket directly
    if (
      status === 'closed' &&
      complaint.status !== 'resolved' &&
      complaint.status !== 'closed' &&
      confirm !== true
    ) {
      return res.status(409).json({
        success: false,
        requiresConfirmation: true,
        error: `Confirmation required to close ${complaint.ticketId} directly from "${complaint.status}" without resolving it first. Resend with confirm: true to proceed.`,
      });
    }

    const previousStatus = complaint.status;
    complaint.status = status;

    if (!complaint.firstResponseAt && status !== 'open') {
      complaint.firstResponseAt = new Date();
    }

    if (status === 'resolved' || status === 'closed') {
      if (!complaint.resolvedAt) {
        complaint.resolvedAt = new Date();
      }
    } else {
      complaint.resolvedAt = null;
    }

    if (resolutionNotes !== undefined) {
      complaint.resolutionNotes = resolutionNotes;
    }

    complaint.activityLog.push({
      action: 'status_changed',
      actor,
      note: note || `Status changed from ${previousStatus} to ${status}`,
    });

    await complaint.save();
    await complaint.populate('assignedAgent');
    const data = complaint.toObject({ virtuals: true });
    data.sla = computeSlaMeta(complaint);

    res.json({
      success: true,
      message: `Complaint ${complaint.ticketId} status updated to ${status}`,
      data,
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteComplaint(req, res, next) {
  try {
    const confirmed =
      req.query.confirm === 'true' || req.body?.confirm === true;
    if (!confirmed) {
      return res.status(409).json({
        success: false,
        requiresConfirmation: true,
        error: 'Destructive operation requires confirmation (?confirm=true).',
      });
    }

    const complaint = await findComplaintByIdentifier(req.params.id);
    if (!complaint) {
      throw new AppError(`Complaint "${req.params.id}" not found`, 404);
    }

    const ticketId = complaint.ticketId;
    await complaint.deleteOne();

    res.json({
      success: true,
      message: `Complaint ${ticketId} permanently deleted`,
      deletedTicketId: ticketId,
    });
  } catch (err) {
    next(err);
  }
}

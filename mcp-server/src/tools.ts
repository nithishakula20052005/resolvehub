import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { ResolveHubApiError, ResolveHubClient } from './apiClient.js';

const CATEGORIES = [
  'Billing & Payment',
  'Order & Delivery',
  'Technical Issue',
  'Account & Access',
  'Product Quality',
  'Refund & Cancellation',
  'Other',
] as const;

const PRIORITIES = ['low', 'medium', 'high', 'critical'] as const;

const STATUSES = [
  'open',
  'in_progress',
  'pending_customer',
  'resolved',
  'closed',
] as const;

const CHANNELS = [
  'email',
  'phone',
  'web_form',
  'chat',
  'claude_mcp',
  'social',
] as const;

const AGENT_ROLES = [
  'Support Specialist',
  'Senior Specialist',
  'Team Lead',
  'Support Manager',
] as const;

const AGENT_STATUSES = ['available', 'busy', 'offline'] as const;

function jsonResult(data: unknown, summary?: string) {
  const payload = summary ? `${summary}\n\n${JSON.stringify(data, null, 2)}` : JSON.stringify(data, null, 2);
  return {
    content: [{ type: 'text' as const, text: payload }],
  };
}

function errorResult(err: unknown) {
  if (err instanceof ResolveHubApiError) {
    if (err.payload.requiresConfirmation) {
      return {
        isError: true,
        content: [
          {
            type: 'text' as const,
            text: `CONFIRMATION REQUIRED: ${err.message}`,
          },
        ],
      };
    }
    return {
      isError: true,
      content: [
        {
          type: 'text' as const,
          text: `ResolveHub API Error (${err.status}): ${err.message}`,
        },
      ],
    };
  }

  return {
    isError: true,
    content: [
      {
        type: 'text' as const,
        text: `Unexpected error: ${err instanceof Error ? err.message : String(err)}`,
      },
    ],
  };
}

export function registerResolveHubTools(server: McpServer, client: ResolveHubClient) {
  // 1. create_complaint
  server.registerTool(
    'create_complaint',
    {
      title: 'Create Complaint',
      description:
        'Register a new customer complaint in ResolveHub with priority, team routing, optional agent assignment, and SLA deadline.',
      inputSchema: {
        customerName: z.string().min(2).describe('Full name of the customer reporting the issue'),
        customerEmail: z.string().email().optional().describe('Customer email address if provided'),
        customerPhone: z.string().optional().describe('Customer phone number if provided'),
        title: z.string().min(3).max(200).describe('Concise summary of the complaint'),
        description: z.string().min(5).max(5000).describe('Detailed complaint context, amounts, order IDs, or symptoms'),
        category: z.enum(CATEGORIES).optional().describe('Complaint category'),
        priority: z.enum(PRIORITIES).optional().describe('Urgency level: low, medium, high, or critical'),
        channel: z.enum(CHANNELS).optional().describe('Intake channel (defaults to claude_mcp)'),
        team: z.string().optional().describe('Support team name (e.g., Finance Support, Technical Support, Billing & Refunds)'),
        assignedAgent: z.string().optional().describe('Optional agent MongoDB ID or agent code (e.g., AGT-101)'),
        agentName: z.string().optional().describe('Optional agent full name to assign immediately'),
        deadlineHours: z.number().positive().max(720).optional().describe('Resolution deadline in hours from now (e.g., 24)'),
        resolutionDeadline: z.string().optional().describe('Explicit ISO-8601 deadline timestamp'),
        tags: z.array(z.string()).optional().describe('Optional tags for categorization'),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
      },
    },
    async (args) => {
      try {
        const res = await client.request('POST', '/api/complaints', {
          body: {
            ...args,
            channel: args.channel || 'claude_mcp',
            actor: 'Claude AI (MCP)',
          },
        });
        return jsonResult(res.data, res.message || 'Complaint created successfully.');
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // 2. get_complaints
  server.registerTool(
    'get_complaints',
    {
      title: 'Get Complaints',
      description:
        'Retrieve and filter complaints from ResolveHub by status, priority, team, SLA breach status, or search keyword.',
      inputSchema: {
        status: z.enum(STATUSES).optional().describe('Filter by ticket status'),
        priority: z.enum(PRIORITIES).optional().describe('Filter by priority'),
        category: z.enum(CATEGORIES).optional().describe('Filter by category'),
        team: z.string().optional().describe('Filter by support team name'),
        assignedAgent: z.string().optional().describe('Filter by agent MongoDB ID or "unassigned"'),
        slaStatus: z.enum(['on_track', 'at_risk', 'breached', 'met']).optional().describe('Filter by computed SLA state'),
        overdueOnly: z.boolean().optional().describe('Set true to return only SLA-breached/overdue complaints'),
        search: z.string().optional().describe('Keyword search across ticket ID, customer, title, or description'),
        limit: z.number().int().min(1).max(100).optional().describe('Maximum results to return (default 25)'),
        page: z.number().int().min(1).optional().describe('Page number for pagination'),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
      },
    },
    async (args) => {
      try {
        const res = await client.request('GET', '/api/complaints', {
          query: {
            ...args,
            limit: args.limit ?? 25,
          },
        });
        return jsonResult(
          { pagination: res.pagination, complaints: res.data },
          `Found ${res.pagination?.total ?? 0} matching complaint(s).`
        );
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // 3. get_complaint_by_id
  server.registerTool(
    'get_complaint_by_id',
    {
      title: 'Get Complaint Details',
      description:
        'View complete details for a single complaint including customer info, SLA countdown, assigned agent, and activity log.',
      inputSchema: {
        complaintId: z.string().min(2).describe('Complaint ticket code (e.g., CMP-1001) or MongoDB _id'),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
      },
    },
    async ({ complaintId }) => {
      try {
        const res = await client.request('GET', `/api/complaints/${encodeURIComponent(complaintId)}`);
        return jsonResult(res.data);
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // 4. update_complaint
  server.registerTool(
    'update_complaint',
    {
      title: 'Update Complaint',
      description:
        'Edit complaint details such as title, description, priority, category, support team, SLA deadline, or resolution notes.',
      inputSchema: {
        complaintId: z.string().min(2).describe('Complaint ticket code (e.g., CMP-1001) or MongoDB _id'),
        customerName: z.string().min(2).optional(),
        customerEmail: z.string().email().optional(),
        customerPhone: z.string().optional(),
        title: z.string().min(3).max(200).optional(),
        description: z.string().min(5).max(5000).optional(),
        category: z.enum(CATEGORIES).optional(),
        priority: z.enum(PRIORITIES).optional(),
        team: z.string().optional(),
        deadlineHours: z.number().positive().max(720).optional(),
        resolutionDeadline: z.string().optional(),
        resolutionNotes: z.string().max(3000).optional(),
        tags: z.array(z.string()).optional(),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
      },
    },
    async ({ complaintId, ...fields }) => {
      try {
        const res = await client.request(
          'PATCH',
          `/api/complaints/${encodeURIComponent(complaintId)}`,
          {
            body: { ...fields, actor: 'Claude AI (MCP)' },
          }
        );
        return jsonResult(res.data, res.message || 'Complaint updated.');
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // 5. assign_complaint
  server.registerTool(
    'assign_complaint',
    {
      title: 'Assign Complaint to Agent',
      description:
        'Assign a complaint to a specific support agent (by MongoDB ID, agent code like AGT-101, or full name) and optionally update its team.',
      inputSchema: {
        complaintId: z.string().min(2).describe('Complaint ticket code (e.g., CMP-1001) or MongoDB _id'),
        agentId: z.string().optional().describe('Agent MongoDB ID or agent code (e.g., AGT-101)'),
        agentName: z.string().optional().describe('Exact full name of the support agent (e.g., Priya Sharma)'),
        team: z.string().optional().describe('Optional team override'),
        autoStart: z.boolean().optional().describe('Automatically transition open complaints to in_progress (default true)'),
        note: z.string().max(500).optional().describe('Assignment note for the audit log'),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
      },
    },
    async ({ complaintId, ...payload }) => {
      if (!payload.agentId && !payload.agentName) {
        return {
          isError: true,
          content: [
            {
              type: 'text' as const,
              text: 'Validation error: provide either agentId or agentName to assign the complaint.',
            },
          ],
        };
      }
      try {
        const res = await client.request(
          'PATCH',
          `/api/complaints/${encodeURIComponent(complaintId)}/assign`,
          {
            body: { ...payload, actor: 'Claude AI (MCP)' },
          }
        );
        const warning = res.workloadWarning ? `\nWarning: ${res.workloadWarning}` : '';
        return jsonResult(res.data, `${res.message || 'Agent assigned.'}${warning}`);
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // 6. update_complaint_status
  server.registerTool(
    'update_complaint_status',
    {
      title: 'Update Complaint Status',
      description:
        'Update a complaint workflow status (open, in_progress, pending_customer, resolved, closed). Closing an active complaint directly without resolving requires confirm=true.',
      inputSchema: {
        complaintId: z.string().min(2).describe('Complaint ticket code (e.g., CMP-1001) or MongoDB _id'),
        status: z.enum(STATUSES).describe('New complaint status'),
        resolutionNotes: z.string().max(3000).optional().describe('Resolution summary or closing notes'),
        note: z.string().max(500).optional().describe('Activity log note'),
        confirm: z
          .boolean()
          .optional()
          .describe('Required (true) when closing an unresolved complaint directly'),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: false,
      },
    },
    async ({ complaintId, ...payload }) => {
      try {
        const res = await client.request(
          'PATCH',
          `/api/complaints/${encodeURIComponent(complaintId)}/status`,
          {
            body: { ...payload, actor: 'Claude AI (MCP)' },
          }
        );
        return jsonResult(res.data, res.message || 'Status updated.');
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // 7. create_agent
  server.registerTool(
    'create_agent',
    {
      title: 'Register Support Agent',
      description:
        'Register a new support agent in ResolveHub with their team assignment, role, availability, and maximum active ticket capacity.',
      inputSchema: {
        name: z.string().min(2).max(100).describe('Full name of the support agent'),
        email: z.string().email().describe('Unique work email address'),
        team: z.string().min(2).max(80).describe('Assigned support team (e.g., Finance Support)'),
        role: z.enum(AGENT_ROLES).optional().describe('Agent role'),
        status: z.enum(AGENT_STATUSES).optional().describe('Current availability status'),
        maxActiveTickets: z.number().int().min(1).max(100).optional().describe('Maximum concurrent active tickets'),
        specialties: z.array(z.string()).optional().describe('Areas of expertise'),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
      },
    },
    async (args) => {
      try {
        const res = await client.request('POST', '/api/agents', { body: args });
        return jsonResult(res.data, res.message || 'Support agent registered.');
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // 8. get_support_analytics
  server.registerTool(
    'get_support_analytics',
    {
      title: 'Get Support Analytics',
      description:
        'Retrieve comprehensive support KPIs, SLA compliance rate, overdue counts, average resolution time, priority/team breakdown, and agent performance.',
      inputSchema: {
        days: z.number().int().min(7).max(90).optional().describe('Trend lookback window in days (default 14)'),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
      },
    },
    async ({ days }) => {
      try {
        const res = await client.request('GET', '/api/analytics', {
          query: { days: days ?? 14 },
        });
        return jsonResult(res.data, 'Retrieved ResolveHub support analytics.');
      } catch (err) {
        return errorResult(err);
      }
    }
  );
}

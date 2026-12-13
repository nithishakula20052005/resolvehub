import { useState } from 'react';
import { Bot, Copy, Check, Terminal, Sparkles, Shield } from 'lucide-react';

const MCP_TOOLS = [
  {
    name: 'create_complaint',
    type: 'Mutation',
    description: 'Register a new complaint with priority, team routing, and SLA deadline.',
  },
  {
    name: 'get_complaints',
    type: 'Read-only',
    description: 'Search and filter complaints by status, priority, team, SLA breach, or keyword.',
  },
  {
    name: 'get_complaint_by_id',
    type: 'Read-only',
    description: 'Retrieve full complaint details, customer info, SLA countdown, and audit log.',
  },
  {
    name: 'update_complaint',
    type: 'Mutation',
    description: 'Edit complaint summary, priority, team, SLA deadline, or resolution notes.',
  },
  {
    name: 'assign_complaint',
    type: 'Mutation',
    description: 'Assign a support agent by ID, agent code, or name and track workload capacity.',
  },
  {
    name: 'update_complaint_status',
    type: 'Mutation + Confirm',
    description: 'Transition complaint status; enforces confirmation when closing unresolved tickets.',
  },
  {
    name: 'create_agent',
    type: 'Mutation',
    description: 'Register a new support agent with team, role, and ticket capacity limits.',
  },
  {
    name: 'get_support_analytics',
    type: 'Read-only',
    description: 'Generate executive KPIs, SLA compliance rates, trends, and agent performance.',
  },
];

const SAMPLE_PROMPTS = [
  'Create a high-priority complaint for customer Rahul. The payment was deducted twice, but the order was not placed. Assign it to the Finance Support team and set a resolution deadline of 24 hours.',
  'Show me all overdue or critical complaints currently open in ResolveHub.',
  'Assign complaint CMP-1004 to Sarah Jenkins and mark it in progress.',
  'Generate a support operations summary using get_support_analytics with SLA compliance and top bottlenecks.',
];

export default function McpIntegrationPage() {
  const mcpUrl = import.meta.env.VITE_MCP_URL || 'http://localhost:4000/mcp';
  const [copiedKey, setCopiedKey] = useState('');

  const claudeDesktopConfig = JSON.stringify(
    {
      mcpServers: {
        resolvehub: {
          command: 'npx',
          args: ['-y', 'mcp-remote', mcpUrl],
        },
      },
    },
    null,
    2
  );

  const claudeCodeConfig = JSON.stringify(
    {
      mcpServers: {
        resolvehub: {
          type: 'http',
          url: mcpUrl,
        },
      },
    },
    null,
    2
  );

  const copyText = async (key, text) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 1800);
  };

  return (
    <div className="space-y-6">
      <div className="card p-6 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white border-0">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/20 px-3 py-1 text-xs font-semibold text-indigo-200 border border-indigo-400/30">
              <Bot className="h-3.5 w-3.5" />
              Model Context Protocol (Streamable HTTP v1)
            </div>
            <h2 className="text-2xl font-bold tracking-tight">
              Connect Claude to ResolveHub
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Claude understands natural-language customer escalations and invokes ResolveHub&apos;s validated MCP tools to create tickets, assign teams, enforce SLA deadlines, and produce live analytics reports.
            </p>
          </div>
          <div className="rounded-xl bg-white/10 px-4 py-3 border border-white/15 backdrop-blur-sm">
            <div className="text-[11px] uppercase tracking-wider text-indigo-200">
              Streamable HTTP Endpoint
            </div>
            <div className="mt-1 font-mono text-sm font-semibold text-white">
              {mcpUrl}
            </div>
          </div>
        </div>
      </div>

      {/* Eight MCP Tools */}
      <div className="card p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Registered MCP Tools (8)
            </h3>
            <p className="text-xs text-slate-500">
              Zod-validated schemas, structured error responses, and confirmation safeguards.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 border border-emerald-200">
            <Shield className="h-3.5 w-3.5" />
            Zod Validated
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {MCP_TOOLS.map((tool) => (
            <div
              key={tool.name}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <code className="text-xs font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">
                  {tool.name}
                </code>
                <span className="text-[11px] font-medium text-slate-500">
                  {tool.type}
                </span>
              </div>
              <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                {tool.description}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Config Snippets */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Terminal className="h-4 w-4 text-indigo-600" />
              <h3 className="text-sm font-semibold text-slate-900">
                Claude Desktop Config (claude_desktop_config.json)
              </h3>
            </div>
            <button
              type="button"
              onClick={() => copyText('desktop', claudeDesktopConfig)}
              className="btn-secondary px-2.5 py-1 text-xs"
            >
              {copiedKey === 'desktop' ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" /> Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" /> Copy
                </>
              )}
            </button>
          </div>
          <pre className="rounded-xl bg-slate-900 p-4 text-xs text-slate-100 overflow-x-auto">
            {claudeDesktopConfig}
          </pre>
        </div>

        <div className="card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Terminal className="h-4 w-4 text-indigo-600" />
              <h3 className="text-sm font-semibold text-slate-900">
                Claude Remote / Streamable HTTP (.mcp.json)
              </h3>
            </div>
            <button
              type="button"
              onClick={() => copyText('http', claudeCodeConfig)}
              className="btn-secondary px-2.5 py-1 text-xs"
            >
              {copiedKey === 'http' ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" /> Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" /> Copy
                </>
              )}
            </button>
          </div>
          <pre className="rounded-xl bg-slate-900 p-4 text-xs text-slate-100 overflow-x-auto">
            {claudeCodeConfig}
          </pre>
        </div>
      </div>

      {/* Sample Prompts */}
      <div className="card p-6">
        <div className="flex items-center gap-2 mb-4">
          <Sparkles className="h-4 w-4 text-indigo-600" />
          <h3 className="text-sm font-semibold text-slate-900">
            Demo Prompts to Try in Claude
          </h3>
        </div>
        <div className="space-y-2.5">
          {SAMPLE_PROMPTS.map((prompt, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3"
            >
              <p className="text-xs text-slate-700 leading-relaxed">{prompt}</p>
              <button
                type="button"
                onClick={() => copyText(`p-${idx}`, prompt)}
                className="btn-secondary shrink-0 px-2.5 py-1 text-xs"
              >
                {copiedKey === `p-${idx}` ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

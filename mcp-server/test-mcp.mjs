import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

const MCP_URL = process.env.MCP_URL || 'http://127.0.0.1:4000/mcp';

async function run() {
  const client = new Client(
    { name: 'resolvehub-e2e-tester', version: '1.0.0' },
    { capabilities: {} }
  );
  const transport = new StreamableHTTPClientTransport(new URL(MCP_URL));
  await client.connect(transport);

  const toolsList = await client.listTools();
  const names = toolsList.tools.map((t) => t.name).sort();
  assert.deepEqual(names, [
    'assign_complaint',
    'create_agent',
    'create_complaint',
    'get_complaint_by_id',
    'get_complaints',
    'get_support_analytics',
    'update_complaint',
    'update_complaint_status',
  ]);
  console.log('Verified all 8 MCP tools:', names.join(', '));

  // 1. create_agent
  const uniqueEmail = `mcp.agent.${Date.now()}@resolvehub.io`;
  const agentRes = await client.callTool({
    name: 'create_agent',
    arguments: {
      name: 'Maya Rao',
      email: uniqueEmail,
      team: 'Finance Support',
      role: 'Senior Specialist',
      maxActiveTickets: 10,
    },
  });
  assert.equal(agentRes.isError, undefined);
  console.log('create_agent passed');

  // 2. create_complaint (Rahul double payment scenario)
  const createRes = await client.callTool({
    name: 'create_complaint',
    arguments: {
      customerName: 'Rahul',
      title: 'Payment deducted twice, order not placed',
      description: 'Payment was deducted twice via UPI, but no order was placed.',
      category: 'Billing & Payment',
      priority: 'high',
      team: 'Finance Support',
      deadlineHours: 24,
    },
  });
  assert.equal(createRes.isError, undefined);
  const createText = createRes.content[0].text;
  const ticketMatch = createText.match(/CMP-\d+/);
  assert.ok(ticketMatch, 'Expected ticketId CMP-xxxx in create_complaint output');
  const ticketId = ticketMatch[0];
  console.log('create_complaint passed:', ticketId);

  // 3. get_complaints
  const listRes = await client.callTool({
    name: 'get_complaints',
    arguments: { search: ticketId },
  });
  assert.equal(listRes.isError, undefined);
  assert.ok(listRes.content[0].text.includes(ticketId));
  console.log('get_complaints passed');

  // 4. get_complaint_by_id
  const detailRes = await client.callTool({
    name: 'get_complaint_by_id',
    arguments: { complaintId: ticketId },
  });
  assert.equal(detailRes.isError, undefined);
  assert.ok(detailRes.content[0].text.includes('Rahul'));
  console.log('get_complaint_by_id passed');

  // 5. update_complaint
  const updateRes = await client.callTool({
    name: 'update_complaint',
    arguments: {
      complaintId: ticketId,
      priority: 'critical',
      tags: ['upi', 'mcp-verified'],
    },
  });
  assert.equal(updateRes.isError, undefined);
  console.log('update_complaint passed');

  // 6. assign_complaint
  const assignRes = await client.callTool({
    name: 'assign_complaint',
    arguments: {
      complaintId: ticketId,
      agentName: 'Maya Rao',
    },
  });
  assert.equal(assignRes.isError, undefined);
  assert.ok(assignRes.content[0].text.includes('Maya Rao'));
  console.log('assign_complaint passed');

  // 7. update_complaint_status (check confirmation guard then resolve)
  const unconfirmedClose = await client.callTool({
    name: 'update_complaint_status',
    arguments: {
      complaintId: ticketId,
      status: 'closed',
    },
  });
  assert.equal(unconfirmedClose.isError, true);
  assert.ok(unconfirmedClose.content[0].text.includes('CONFIRMATION REQUIRED'));

  const resolveRes = await client.callTool({
    name: 'update_complaint_status',
    arguments: {
      complaintId: ticketId,
      status: 'resolved',
      resolutionNotes: 'Refund initiated via gateway.',
    },
  });
  assert.equal(resolveRes.isError, undefined);
  console.log('update_complaint_status passed');

  // 8. get_support_analytics
  const analyticsRes = await client.callTool({
    name: 'get_support_analytics',
    arguments: { days: 14 },
  });
  assert.equal(analyticsRes.isError, undefined);
  assert.ok(analyticsRes.content[0].text.includes('resolutionRate'));
  console.log('get_support_analytics passed');

  await transport.close();
  console.log('All 8 MCP tools verified end-to-end over Streamable HTTP!');
}

run().catch((err) => {
  console.error('MCP E2E test failed:', err);
  process.exit(1);
});

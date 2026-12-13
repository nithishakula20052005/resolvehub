import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { createApp } from '../server.js';
import Agent from '../models/Agent.js';
import Complaint from '../models/Complaint.js';
import User from '../models/User.js';

const TEST_MONGO_URI =
  process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/resolvehub_test';

let server;
let baseUrl;
let createdAgentId;
let createdTicketId;

describe('ResolveHub Backend API Integration Tests', () => {
  before(async () => {
    await mongoose.connect(TEST_MONGO_URI);
    await Complaint.deleteMany({});
    await Agent.deleteMany({});
    await User.deleteMany({});

    const app = createApp();
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await Complaint.deleteMany({});
    await Agent.deleteMany({});
    await User.deleteMany({});
    await mongoose.disconnect();
  });

  it('POST /api/auth/login authenticates demo user and GET /api/auth/me verifies token', async () => {
    const badRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'nithin.admin', password: 'wrongpassword' }),
    });
    assert.equal(badRes.status, 401);

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'nithin.admin', password: 'Resolve#2026' }),
    });
    assert.equal(loginRes.status, 200);
    const loginBody = await loginRes.json();
    assert.equal(loginBody.success, true);
    assert.ok(loginBody.data.token);
    assert.equal(loginBody.data.user.username, 'nithin.admin');

    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${loginBody.data.token}` },
    });
    assert.equal(meRes.status, 200);
    const meBody = await meRes.json();
    assert.equal(meBody.data.email, 'admin@resolvehub.io');
  });

  it('GET /health returns service metadata and connected DB', async () => {
    const res = await fetch(`${baseUrl}/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.success, true);
    assert.equal(body.database, 'connected');
  });

  it('POST /api/agents validates input and registers an agent', async () => {
    const badRes = await fetch(`${baseUrl}/api/agents`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'A', email: 'not-an-email', team: 'Finance Support' }),
    });
    assert.equal(badRes.status, 400);

    const res = await fetch(`${baseUrl}/api/agents`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Priya Sharma',
        email: 'priya.test@resolvehub.io',
        team: 'Finance Support',
        role: 'Team Lead',
        maxActiveTickets: 8,
      }),
    });
    assert.equal(res.status, 201);
    const body = await res.json();
    assert.equal(body.success, true);
    assert.match(body.data.agentCode, /^AGT-\d+$/);
    createdAgentId = body.data._id;

    // Duplicate email rejected with 409
    const dupRes = await fetch(`${baseUrl}/api/agents`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Priya Clone',
        email: 'priya.test@resolvehub.io',
        team: 'Finance Support',
      }),
    });
    assert.equal(dupRes.status, 409);
  });

  it('POST /api/complaints creates Rahul double-payment complaint with 24h SLA', async () => {
    const res = await fetch(`${baseUrl}/api/complaints`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: 'Rahul',
        title: 'Payment deducted twice, order not placed',
        description:
          'Customer reports UPI payment was deducted twice during checkout, but no order was placed.',
        category: 'Billing & Payment',
        priority: 'high',
        team: 'Finance Support',
        channel: 'claude_mcp',
        deadlineHours: 24,
      }),
    });
    assert.equal(res.status, 201);
    const body = await res.json();
    assert.equal(body.success, true);
    assert.match(body.data.ticketId, /^CMP-\d+$/);
    assert.equal(body.data.priority, 'high');
    assert.equal(body.data.team, 'Finance Support');
    assert.equal(body.data.sla.isOverdue, false);
    createdTicketId = body.data.ticketId;
  });

  it('GET /api/complaints and GET /api/complaints/:id retrieve complaint by ticketId', async () => {
    const listRes = await fetch(`${baseUrl}/api/complaints?priority=high&search=Rahul`);
    assert.equal(listRes.status, 200);
    const listBody = await listRes.json();
    assert.equal(listBody.data.length, 1);
    assert.equal(listBody.data[0].ticketId, createdTicketId);

    const detailRes = await fetch(`${baseUrl}/api/complaints/${createdTicketId}`);
    assert.equal(detailRes.status, 200);
    const detailBody = await detailRes.json();
    assert.equal(detailBody.data.customerName, 'Rahul');
  });

  it('PATCH /api/complaints/:id/assign assigns agent by name and starts ticket', async () => {
    const res = await fetch(`${baseUrl}/api/complaints/${createdTicketId}/assign`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        agentName: 'Priya Sharma',
        actor: 'Claude AI (MCP)',
      }),
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.data.assignedAgent._id, createdAgentId);
    assert.equal(body.data.status, 'in_progress');
    assert.ok(body.data.firstResponseAt);
  });

  it('PATCH /api/complaints/:id/status enforces confirmation on direct close and resolves cleanly', async () => {
    const unconfirmedClose = await fetch(
      `${baseUrl}/api/complaints/${createdTicketId}/status`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'closed' }),
      }
    );
    assert.equal(unconfirmedClose.status, 409);
    const unconfirmedBody = await unconfirmedClose.json();
    assert.equal(unconfirmedBody.requiresConfirmation, true);

    const resolveRes = await fetch(
      `${baseUrl}/api/complaints/${createdTicketId}/status`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: 'resolved',
          resolutionNotes: 'Duplicate charge refunded via payment gateway.',
        }),
      }
    );
    assert.equal(resolveRes.status, 200);
    const resolvedBody = await resolveRes.json();
    assert.equal(resolvedBody.data.status, 'resolved');
    assert.ok(resolvedBody.data.resolvedAt);
    assert.equal(resolvedBody.data.sla.slaStatus, 'met');
  });

  it('GET /api/analytics computes accurate metrics', async () => {
    const res = await fetch(`${baseUrl}/api/analytics?days=14`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.data.overview.totalComplaints, 1);
    assert.equal(body.data.overview.resolvedComplaints, 1);
    assert.equal(body.data.overview.resolutionRate, 100);
    assert.equal(body.data.agentPerformance.length, 1);
  });

  it('DELETE /api/complaints/:id requires confirmation and deletes cleanly', async () => {
    const noConfirm = await fetch(`${baseUrl}/api/complaints/${createdTicketId}`, {
      method: 'DELETE',
    });
    assert.equal(noConfirm.status, 409);

    const confirmed = await fetch(
      `${baseUrl}/api/complaints/${createdTicketId}?confirm=true`,
      { method: 'DELETE' }
    );
    assert.equal(confirmed.status, 200);
  });
});

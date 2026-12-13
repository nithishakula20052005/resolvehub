import dotenv from 'dotenv';
import mongoose from 'mongoose';
import Agent from './models/Agent.js';
import Complaint from './models/Complaint.js';
import User from './models/User.js';
import { DEMO_USERS } from './controllers/authController.js';
import { hashPassword } from './utils/authToken.js';

dotenv.config();

const hoursAgo = (h) => new Date(Date.now() - h * 60 * 60 * 1000);
const hoursFromNow = (h) => new Date(Date.now() + h * 60 * 60 * 1000);

export async function seedDatabase({ clearExisting = true } = {}) {
  if (clearExisting) {
    await Complaint.deleteMany({});
    await Agent.deleteMany({});
    await User.deleteMany({});
  }

  await User.insertMany(
    DEMO_USERS.map((u) => ({
      name: u.name,
      username: u.username,
      email: u.email,
      passwordHash: hashPassword(u.password),
      role: u.role,
      team: u.team,
    }))
  );

  const agents = await Agent.insertMany([
    {
      agentCode: 'AGT-101',
      name: 'Priya Sharma',
      email: 'priya.sharma@resolvehub.io',
      team: 'Finance Support',
      role: 'Team Lead',
      status: 'available',
      maxActiveTickets: 8,
      specialties: ['Double Charges', 'Payment Gateways', 'Settlements'],
    },
    {
      agentCode: 'AGT-102',
      name: 'Arjun Mehta',
      email: 'arjun.mehta@resolvehub.io',
      team: 'Technical Support',
      role: 'Senior Specialist',
      status: 'available',
      maxActiveTickets: 10,
      specialties: ['API Errors', 'SSO & OAuth', 'Mobile App Crashes'],
    },
    {
      agentCode: 'AGT-103',
      name: 'Sarah Jenkins',
      email: 'sarah.jenkins@resolvehub.io',
      team: 'Billing & Refunds',
      role: 'Support Specialist',
      status: 'busy',
      maxActiveTickets: 8,
      specialties: ['Invoices', 'Subscription Upgrades', 'Chargebacks'],
    },
    {
      agentCode: 'AGT-104',
      name: 'Vikram Nair',
      email: 'vikram.nair@resolvehub.io',
      team: 'Order Operations',
      role: 'Support Specialist',
      status: 'available',
      maxActiveTickets: 12,
      specialties: ['Delayed Shipments', 'Damaged Parcels', 'Address Updates'],
    },
    {
      agentCode: 'AGT-105',
      name: 'Elena Rostova',
      email: 'elena.rostova@resolvehub.io',
      team: 'Account Security',
      role: 'Support Manager',
      status: 'available',
      maxActiveTickets: 6,
      specialties: ['2FA Lockouts', 'Suspicious Logins', 'Data Compliance'],
    },
  ]);

  const byCode = Object.fromEntries(agents.map((a) => [a.agentCode, a]));

  const complaints = [
    {
      ticketId: 'CMP-1001',
      customerName: 'Rahul Verma',
      customerEmail: 'rahul.verma@example.com',
      customerPhone: '+91-9876543210',
      title: 'Double payment deducted but order not placed',
      description:
        'Customer paid INR 4,850 twice via UPI during checkout. Both debits succeeded on bank statement, but no order confirmation or order ID was generated.',
      category: 'Billing & Payment',
      priority: 'high',
      status: 'in_progress',
      channel: 'claude_mcp',
      team: 'Finance Support',
      assignedAgent: byCode['AGT-101']._id,
      createdAt: hoursAgo(3),
      firstResponseAt: hoursAgo(2.5),
      resolutionDeadline: hoursFromNow(21),
      tags: ['upi', 'double-charge', 'checkout'],
      activityLog: [
        {
          action: 'complaint_created',
          actor: 'Claude AI (MCP)',
          note: 'Created high-priority complaint for Finance Support with 24h SLA',
          timestamp: hoursAgo(3),
        },
        {
          action: 'agent_assigned',
          actor: 'Support Manager',
          note: 'Assigned to Priya Sharma (Finance Support)',
          timestamp: hoursAgo(2.5),
        },
      ],
    },
    {
      ticketId: 'CMP-1002',
      customerName: 'Ananya Iyer',
      customerEmail: 'ananya.iyer@acme.co',
      title: 'Production webhook failing with 502 Bad Gateway',
      description:
        'All invoice.paid webhook events started returning 502 errors since 08:00 UTC, blocking automated order fulfillment.',
      category: 'Technical Issue',
      priority: 'critical',
      status: 'open',
      channel: 'email',
      team: 'Technical Support',
      assignedAgent: byCode['AGT-102']._id,
      createdAt: hoursAgo(6),
      firstResponseAt: hoursAgo(5),
      resolutionDeadline: hoursAgo(2), // Overdue SLA breach!
      tags: ['webhook', '502', 'enterprise'],
      activityLog: [
        {
          action: 'complaint_created',
          actor: 'Support Desk',
          note: 'Logged critical technical outage complaint',
          timestamp: hoursAgo(6),
        },
      ],
    },
    {
      ticketId: 'CMP-1003',
      customerName: 'Marcus Chen',
      customerEmail: 'm.chen@northstar.io',
      title: 'Locked out after 2FA device replacement',
      description:
        'Lost authenticator device and backup codes were not saved. Needs identity verification and 2FA reset to access billing portal.',
      category: 'Account & Access',
      priority: 'high',
      status: 'pending_customer',
      channel: 'web_form',
      team: 'Account Security',
      assignedAgent: byCode['AGT-105']._id,
      createdAt: hoursAgo(22),
      firstResponseAt: hoursAgo(21),
      resolutionDeadline: hoursFromNow(2), // At risk!
      tags: ['2fa', 'lockout'],
      activityLog: [
        {
          action: 'complaint_created',
          actor: 'Web Portal',
          note: 'Submitted account recovery request',
          timestamp: hoursAgo(22),
        },
        {
          action: 'status_changed',
          actor: 'Elena Rostova',
          note: 'Requested government ID verification from customer',
          timestamp: hoursAgo(20),
        },
      ],
    },
    {
      ticketId: 'CMP-1004',
      customerName: 'Neha Kapoor',
      customerEmail: 'neha.k@retailhub.in',
      title: 'Refund not credited 9 days after cancellation',
      description:
        'Order #ORD-88214 was cancelled within 10 minutes of purchase. Cancellation email received, but card refund has not appeared yet.',
      category: 'Refund & Cancellation',
      priority: 'high',
      status: 'open',
      channel: 'phone',
      team: 'Billing & Refunds',
      assignedAgent: null,
      createdAt: hoursAgo(30),
      resolutionDeadline: hoursAgo(6), // Overdue & unassigned!
      tags: ['refund-delay', 'card'],
      activityLog: [
        {
          action: 'complaint_created',
          actor: 'Phone Desk',
          note: 'Escalated delayed refund complaint',
          timestamp: hoursAgo(30),
        },
      ],
    },
    {
      ticketId: 'CMP-1005',
      customerName: 'David Miller',
      customerEmail: 'david@millerlogistics.com',
      title: 'Shipment stuck at regional hub for 5 days',
      description:
        'Tracking number TRK-99301 shows no scan updates since Monday. Customer needs urgent delivery for Friday event.',
      category: 'Order & Delivery',
      priority: 'medium',
      status: 'in_progress',
      channel: 'chat',
      team: 'Order Operations',
      assignedAgent: byCode['AGT-104']._id,
      createdAt: hoursAgo(18),
      firstResponseAt: hoursAgo(17.5),
      resolutionDeadline: hoursFromNow(30),
      tags: ['courier', 'delayed-shipment'],
      activityLog: [
        {
          action: 'complaint_created',
          actor: 'Live Chat',
          note: 'Customer reported stalled parcel tracking',
          timestamp: hoursAgo(18),
        },
      ],
    },
    {
      ticketId: 'CMP-1006',
      customerName: 'Sophia Patel',
      customerEmail: 'sophia@designcraft.co',
      title: 'Duplicate seat billing on annual Pro invoice',
      description:
        'Team removed 3 inactive seats before renewal date, yet the renewal invoice billed for 15 seats instead of 12.',
      category: 'Billing & Payment',
      priority: 'medium',
      status: 'resolved',
      channel: 'email',
      team: 'Billing & Refunds',
      assignedAgent: byCode['AGT-103']._id,
      createdAt: hoursAgo(52),
      firstResponseAt: hoursAgo(51),
      resolvedAt: hoursAgo(36),
      resolutionDeadline: hoursAgo(4),
      resolutionNotes:
        'Issued credit note #CN-441 for 3 seats ($147) and corrected upcoming subscription seat count.',
      tags: ['invoice', 'credit-note'],
      activityLog: [
        {
          action: 'status_changed',
          actor: 'Sarah Jenkins',
          note: 'Resolved with prorated credit note #CN-441',
          timestamp: hoursAgo(36),
        },
      ],
    },
    {
      ticketId: 'CMP-1007',
      customerName: 'Rohan Deshmukh',
      customerEmail: 'rohan@finstack.in',
      title: 'CSV export truncates unicode customer names',
      description:
        'Exporting monthly complaint reports drops accented characters when opened in Excel due to missing UTF-8 BOM.',
      category: 'Technical Issue',
      priority: 'low',
      status: 'resolved',
      channel: 'web_form',
      team: 'Technical Support',
      assignedAgent: byCode['AGT-102']._id,
      createdAt: hoursAgo(96),
      firstResponseAt: hoursAgo(94),
      resolvedAt: hoursAgo(68),
      resolutionDeadline: hoursAgo(24),
      resolutionNotes:
        'Added UTF-8 BOM header to CSV exporter in v2.4.1 release and verified with customer file.',
      tags: ['csv', 'encoding'],
      activityLog: [
        {
          action: 'status_changed',
          actor: 'Arjun Mehta',
          note: 'Shipped fix in v2.4.1 and verified with customer',
          timestamp: hoursAgo(68),
        },
      ],
    },
    {
      ticketId: 'CMP-1008',
      customerName: 'Claire Dubois',
      customerEmail: 'claire@atelier-paris.fr',
      title: 'Incorrect tax rate applied on EU VAT invoice',
      description:
        'Provided valid French VAT ID during onboarding, but invoice still included 20% domestic VAT instead of reverse charge.',
      category: 'Billing & Payment',
      priority: 'medium',
      status: 'resolved',
      channel: 'email',
      team: 'Finance Support',
      assignedAgent: byCode['AGT-101']._id,
      createdAt: hoursAgo(120),
      firstResponseAt: hoursAgo(118),
      resolvedAt: hoursAgo(96),
      resolutionDeadline: hoursAgo(72),
      resolutionNotes:
        'Validated EU VAT ID in VIES, reissued zero-rated invoice, and refunded VAT difference.',
      tags: ['vat', 'eu-tax'],
      activityLog: [
        {
          action: 'status_changed',
          actor: 'Priya Sharma',
          note: 'Reissued VAT-exempt invoice and refunded tax difference',
          timestamp: hoursAgo(96),
        },
      ],
    },
    {
      ticketId: 'CMP-1009',
      customerName: 'Karan Malhotra',
      customerEmail: 'karan@cloudnine.io',
      title: 'Damaged hardware unit received in sealed box',
      description:
        'POS terminal screen arrived cracked despite intact outer packaging. Needs immediate replacement unit.',
      category: 'Product Quality',
      priority: 'high',
      status: 'closed',
      channel: 'phone',
      team: 'Order Operations',
      assignedAgent: byCode['AGT-104']._id,
      createdAt: hoursAgo(144),
      firstResponseAt: hoursAgo(143),
      resolvedAt: hoursAgo(115),
      resolutionDeadline: hoursAgo(120), // Resolved slightly after 24h SLA -> breached example
      resolutionNotes:
        'Dispatched overnight replacement #ORD-90122 and arranged free pickup of damaged unit.',
      tags: ['hardware', 'replacement'],
      activityLog: [
        {
          action: 'status_changed',
          actor: 'Vikram Nair',
          note: 'Replacement delivered and confirmed by customer',
          timestamp: hoursAgo(115),
        },
      ],
    },
    {
      ticketId: 'CMP-1010',
      customerName: 'Emily Watson',
      customerEmail: 'emily.w@brightedu.org',
      title: 'SSO SAML metadata URL throws certificate warning',
      description:
        'Okta integration failed after certificate rotation; team cannot log in via SAML SSO.',
      category: 'Account & Access',
      priority: 'critical',
      status: 'resolved',
      channel: 'claude_mcp',
      team: 'Account Security',
      assignedAgent: byCode['AGT-105']._id,
      createdAt: hoursAgo(72),
      firstResponseAt: hoursAgo(71.7),
      resolvedAt: hoursAgo(69.5),
      resolutionDeadline: hoursAgo(68),
      resolutionNotes:
        'Updated customer IdP X.509 certificate fingerprint and confirmed live SAML login.',
      tags: ['sso', 'okta', 'saml'],
      activityLog: [
        {
          action: 'status_changed',
          actor: 'Elena Rostova',
          note: 'Rotated SAML certificate and restored SSO within 2.5h',
          timestamp: hoursAgo(69.5),
        },
      ],
    },
  ];

  await Complaint.insertMany(complaints);
  return { agentsCount: agents.length, complaintsCount: complaints.length };
}

const isDirectExecution =
  process.argv[1] &&
  import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());

if (isDirectExecution) {
  const mongoUri =
    process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/resolvehub';
  mongoose
    .connect(mongoUri)
    .then(async () => {
      const result = await seedDatabase({ clearExisting: true });
      console.log(
        `[ResolveHub Seed] Seeded ${result.agentsCount} agents and ${result.complaintsCount} complaints.`
      );
      await mongoose.disconnect();
      process.exit(0);
    })
    .catch((err) => {
      console.error('[ResolveHub Seed] Error:', err);
      process.exit(1);
    });
}

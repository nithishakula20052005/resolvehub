import mongoose from 'mongoose';

export const VALID_TEAMS = [
  'Finance Support',
  'Technical Support',
  'Billing & Refunds',
  'Order Operations',
  'Account Security',
  'General Support',
];

export const VALID_AGENT_ROLES = [
  'Support Specialist',
  'Senior Specialist',
  'Team Lead',
  'Support Manager',
];

export const VALID_AGENT_STATUSES = ['available', 'busy', 'offline'];

const agentSchema = new mongoose.Schema(
  {
    agentCode: {
      type: String,
      unique: true,
      trim: true,
      uppercase: true,
    },
    name: {
      type: String,
      required: [true, 'Agent name is required'],
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    email: {
      type: String,
      required: [true, 'Agent email is required'],
      unique: true,
      trim: true,
      lowercase: true,
    },
    team: {
      type: String,
      required: [true, 'Team assignment is required'],
      trim: true,
      default: 'General Support',
    },
    role: {
      type: String,
      trim: true,
      default: 'Support Specialist',
    },
    status: {
      type: String,
      enum: VALID_AGENT_STATUSES,
      default: 'available',
    },
    maxActiveTickets: {
      type: Number,
      default: 10,
      min: 1,
      max: 100,
    },
    specialties: {
      type: [String],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

agentSchema.pre('save', async function assignAgentCode(next) {
  if (!this.agentCode) {
    const lastAgent = await this.constructor
      .findOne({ agentCode: /^AGT-\d+$/ })
      .sort({ createdAt: -1 })
      .lean();
    let nextNum = 101;
    if (lastAgent?.agentCode) {
      const parsed = Number.parseInt(lastAgent.agentCode.replace('AGT-', ''), 10);
      if (!Number.isNaN(parsed)) {
        nextNum = parsed + 1;
      }
    }
    this.agentCode = `AGT-${nextNum}`;
  }
  next();
});

const Agent = mongoose.model('Agent', agentSchema);
export default Agent;

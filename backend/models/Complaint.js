import mongoose from 'mongoose';
import { computeResolutionDeadline, computeSlaMeta } from '../utils/sla.js';

export const VALID_CATEGORIES = [
  'Billing & Payment',
  'Order & Delivery',
  'Technical Issue',
  'Account & Access',
  'Product Quality',
  'Refund & Cancellation',
  'Other',
];

export const VALID_PRIORITIES = ['low', 'medium', 'high', 'critical'];

export const VALID_STATUSES = [
  'open',
  'in_progress',
  'pending_customer',
  'resolved',
  'closed',
];

export const VALID_CHANNELS = [
  'email',
  'phone',
  'web_form',
  'chat',
  'claude_mcp',
  'social',
];

const activityLogSchema = new mongoose.Schema(
  {
    action: { type: String, required: true, trim: true },
    actor: { type: String, default: 'System', trim: true },
    note: { type: String, default: '', trim: true },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const complaintSchema = new mongoose.Schema(
  {
    ticketId: {
      type: String,
      unique: true,
      trim: true,
      uppercase: true,
    },
    customerName: {
      type: String,
      required: [true, 'Customer name is required'],
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    customerEmail: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
    },
    customerPhone: {
      type: String,
      trim: true,
      default: '',
    },
    title: {
      type: String,
      required: [true, 'Complaint title is required'],
      trim: true,
      minlength: 3,
      maxlength: 200,
    },
    description: {
      type: String,
      required: [true, 'Complaint description is required'],
      trim: true,
      minlength: 5,
      maxlength: 5000,
    },
    category: {
      type: String,
      enum: VALID_CATEGORIES,
      default: 'Other',
    },
    priority: {
      type: String,
      enum: VALID_PRIORITIES,
      default: 'medium',
    },
    status: {
      type: String,
      enum: VALID_STATUSES,
      default: 'open',
    },
    channel: {
      type: String,
      enum: VALID_CHANNELS,
      default: 'web_form',
    },
    team: {
      type: String,
      trim: true,
      default: 'General Support',
    },
    assignedAgent: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Agent',
      default: null,
    },
    resolutionDeadline: {
      type: Date,
      required: true,
    },
    firstResponseAt: {
      type: Date,
      default: null,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    resolutionNotes: {
      type: String,
      trim: true,
      default: '',
      maxlength: 3000,
    },
    tags: {
      type: [String],
      default: [],
    },
    activityLog: {
      type: [activityLogSchema],
      default: [],
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

complaintSchema.index({ status: 1, priority: 1, resolutionDeadline: 1 });
complaintSchema.index({ assignedAgent: 1, status: 1 });
complaintSchema.index({ team: 1, createdAt: -1 });

complaintSchema.virtual('sla').get(function getSla() {
  return computeSlaMeta(this);
});

complaintSchema.pre('validate', async function prepareComplaint(next) {
  if (!this.resolutionDeadline) {
    this.resolutionDeadline = computeResolutionDeadline({
      priority: this.priority,
      fromDate: this.createdAt || new Date(),
    });
  }
  if (!this.ticketId) {
    const existing = await this.constructor
      .find({ ticketId: /^CMP-\d+$/ })
      .select('ticketId')
      .lean();
    let maxNum = 1000;
    for (const item of existing) {
      const parsed = Number.parseInt(item.ticketId.replace('CMP-', ''), 10);
      if (!Number.isNaN(parsed) && parsed > maxNum) {
        maxNum = parsed;
      }
    }
    this.ticketId = `CMP-${maxNum + 1}`;
  }
  next();
});

const Complaint = mongoose.model('Complaint', complaintSchema);
export default Complaint;

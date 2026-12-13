import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import complaintRoutes from './routes/complaintRoutes.js';
import agentRoutes from './routes/agentRoutes.js';
import analyticsRoutes from './routes/analyticsRoutes.js';
import authRoutes from './routes/authRoutes.js';
import { ensureDemoUsers } from './controllers/authController.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { optionalApiKeyAuth } from './middleware/auth.js';
import {
  VALID_CATEGORIES,
  VALID_CHANNELS,
  VALID_PRIORITIES,
  VALID_STATUSES,
} from './models/Complaint.js';
import {
  VALID_AGENT_ROLES,
  VALID_AGENT_STATUSES,
  VALID_TEAMS,
} from './models/Agent.js';
import { DEFAULT_SLA_HOURS } from './utils/sla.js';

dotenv.config();

export function createApp() {
  const app = express();

  const allowedOrigins = (process.env.CORS_ORIGIN || '*')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.use(helmet());
  app.use(
    cors({
      origin: allowedOrigins.includes('*') ? true : allowedOrigins,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  if (process.env.NODE_ENV !== 'test') {
    app.use(morgan('dev'));
  }

  app.get('/health', (_req, res) => {
    const dbState = mongoose.connection.readyState;
    const stateLabel =
      dbState === 1
        ? 'connected'
        : dbState === 2
          ? 'connecting'
          : 'disconnected';

    res.json({
      success: true,
      service: 'ResolveHub Backend API',
      tagline: 'Every complaint deserves a resolution.',
      database: stateLabel,
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/meta', (_req, res) => {
    res.json({
      success: true,
      data: {
        teams: VALID_TEAMS,
        categories: VALID_CATEGORIES,
        priorities: VALID_PRIORITIES,
        statuses: VALID_STATUSES,
        channels: VALID_CHANNELS,
        agentRoles: VALID_AGENT_ROLES,
        agentStatuses: VALID_AGENT_STATUSES,
        defaultSlaHours: DEFAULT_SLA_HOURS,
      },
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api', optionalApiKeyAuth);
  app.use('/api/complaints', complaintRoutes);
  app.use('/api/agents', agentRoutes);
  app.use('/api/analytics', analyticsRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export async function startServer() {
  const port = Number.parseInt(process.env.PORT || '5000', 10);
  const mongoUri =
    process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/resolvehub';

  await mongoose.connect(mongoUri);
  await ensureDemoUsers();
  console.log(`[ResolveHub] Connected to MongoDB: ${mongoUri}`);

  const app = createApp();
  const server = app.listen(port, () => {
    console.log(`[ResolveHub] Backend API listening on http://localhost:${port}`);
  });

  return server;
}

const isDirectExecution =
  process.argv[1] &&
  import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());

if (isDirectExecution) {
  startServer().catch((err) => {
    console.error('[ResolveHub] Failed to start server:', err);
    process.exit(1);
  });
}

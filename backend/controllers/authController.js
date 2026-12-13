import { z } from 'zod';
import User from '../models/User.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  hashPassword,
  signAuthToken,
  verifyAuthToken,
  verifyPassword,
} from '../utils/authToken.js';

export const DEMO_USERS = [
  {
    name: 'Nithin Kumar',
    username: 'nithin.admin',
    email: 'admin@resolvehub.io',
    password: 'Resolve#2026',
    role: 'admin',
    team: 'Operations',
  },
  {
    name: 'Priya Sharma',
    username: 'priya.fin',
    email: 'priya.sharma@resolvehub.io',
    password: 'Finance@4821',
    role: 'manager',
    team: 'Finance Support',
  },
  {
    name: 'Arjun Mehta',
    username: 'arjun.tech',
    email: 'arjun.mehta@resolvehub.io',
    password: 'TechSup!9042',
    role: 'agent',
    team: 'Technical Support',
  },
];

export const loginSchema = z.object({
  identifier: z.string().trim().min(2, 'Username or email is required'),
  password: z.string().min(4, 'Password is required'),
});

export async function ensureDemoUsers() {
  const count = await User.countDocuments();
  if (count > 0) return;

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
}

export async function login(req, res, next) {
  try {
    await ensureDemoUsers();
    const { identifier, password } = req.validatedBody;
    const normalized = identifier.toLowerCase();

    const user = await User.findOne({
      $or: [{ username: normalized }, { email: normalized }],
    }).select('+passwordHash');

    if (!user || !verifyPassword(password, user.passwordHash)) {
      throw new AppError('Invalid username/email or password', 401);
    }

    const token = signAuthToken({
      sub: String(user._id),
      username: user.username,
      email: user.email,
      role: user.role,
      name: user.name,
      team: user.team,
    });

    res.json({
      success: true,
      message: `Welcome back, ${user.name}`,
      data: {
        token,
        user: {
          id: String(user._id),
          name: user.name,
          username: user.username,
          email: user.email,
          role: user.role,
          team: user.team,
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getCurrentUser(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    const payload = verifyAuthToken(token);
    if (!payload) {
      throw new AppError('Unauthorized: invalid or expired session token', 401);
    }

    const user = await User.findById(payload.sub).lean();
    if (!user) {
      throw new AppError('User account no longer exists', 401);
    }

    res.json({
      success: true,
      data: {
        id: String(user._id),
        name: user.name,
        username: user.username,
        email: user.email,
        role: user.role,
        team: user.team,
      },
    });
  } catch (err) {
    next(err);
  }
}

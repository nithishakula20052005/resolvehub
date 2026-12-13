import { Router } from 'express';
import {
  getCurrentUser,
  login,
  loginSchema,
} from '../controllers/authController.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.post('/login', validateBody(loginSchema), login);
router.get('/me', getCurrentUser);

export default router;

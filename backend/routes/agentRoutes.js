import { Router } from 'express';
import {
  createAgent,
  createAgentSchema,
  deleteAgent,
  getAgentById,
  listAgents,
  updateAgent,
  updateAgentSchema,
} from '../controllers/agentController.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.get('/', listAgents);
router.post('/', validateBody(createAgentSchema), createAgent);
router.get('/:id', getAgentById);
router.put('/:id', validateBody(updateAgentSchema), updateAgent);
router.patch('/:id', validateBody(updateAgentSchema), updateAgent);
router.delete('/:id', deleteAgent);

export default router;

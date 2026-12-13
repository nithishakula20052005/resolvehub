import { Router } from 'express';
import {
  assignComplaint,
  assignComplaintSchema,
  createComplaint,
  createComplaintSchema,
  deleteComplaint,
  getComplaintById,
  listComplaints,
  updateComplaint,
  updateComplaintSchema,
  updateComplaintStatus,
  updateStatusSchema,
} from '../controllers/complaintController.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.get('/', listComplaints);
router.post('/', validateBody(createComplaintSchema), createComplaint);
router.get('/:id', getComplaintById);
router.put('/:id', validateBody(updateComplaintSchema), updateComplaint);
router.patch('/:id', validateBody(updateComplaintSchema), updateComplaint);
router.patch('/:id/assign', validateBody(assignComplaintSchema), assignComplaint);
router.patch('/:id/status', validateBody(updateStatusSchema), updateComplaintStatus);
router.delete('/:id', deleteComplaint);

export default router;

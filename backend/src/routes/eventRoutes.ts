import { Router } from 'express';
import { bookTicketsHandler } from '../controllers/bookingController';
import {
  addSeatsHandler,
  createEventHandler,
  deleteEventHandler,
  listUpcomingEventsHandler,
  searchEventsHandler,
  updateEventHandler,
} from '../controllers/eventController';
import { authenticate, requireRole } from '../middleware/authMiddleware';
import {
  validateBody,
  validateObjectIdParam,
  validateQuery,
} from '../middleware/validateRequest';
import {
  addSeatsSchema,
  createEventSchema,
  searchEventsSchema,
  updateEventSchema,
} from '../validators/eventValidators';
import { bookTicketsSchema } from '../validators/bookingValidators';

const router = Router();

router.use(authenticate);

router.get('/', listUpcomingEventsHandler);
router.get('/search', validateQuery(searchEventsSchema), searchEventsHandler);

router.post('/', requireRole('admin'), validateBody(createEventSchema), createEventHandler);
router.put(
  '/:id',
  requireRole('admin'),
  validateObjectIdParam('id'),
  validateBody(updateEventSchema),
  updateEventHandler
);
router.delete(
  '/:id',
  requireRole('admin'),
  validateObjectIdParam('id'),
  deleteEventHandler
);
router.post(
  '/:id/add-seats',
  requireRole('admin'),
  validateObjectIdParam('id'),
  validateBody(addSeatsSchema),
  addSeatsHandler
);
router.post(
  '/:id/book',
  validateObjectIdParam('id'),
  validateBody(bookTicketsSchema),
  bookTicketsHandler
);

export default router;

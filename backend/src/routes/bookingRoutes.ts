import { Router } from 'express';
import { cancelBookingHandler, getMyBookingsHandler } from '../controllers/bookingController';
import { authenticate } from '../middleware/authMiddleware';
import { validateObjectIdParam } from '../middleware/validateRequest';

const router = Router();

router.use(authenticate);

router.get('/me', getMyBookingsHandler);
router.post('/:id/cancel', validateObjectIdParam('id'), cancelBookingHandler);

export default router;

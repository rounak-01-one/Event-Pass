import { Router } from 'express';
import { loginHandler, registerHandler } from '../controllers/authController';
import { validateBody } from '../middleware/validateRequest';
import { loginSchema, registerSchema } from '../validators/authValidators';

const router = Router();

router.post('/register', validateBody(registerSchema), registerHandler);
router.post('/login', validateBody(loginSchema), loginHandler);

export default router;

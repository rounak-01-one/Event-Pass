import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { ErrorCodes } from '../constants/errorCodes';
import { IUser, User } from '../models/User';
import { UserRole } from '../types/express';
import { AppError } from '../utils/AppError';
import { isDuplicateKeyError } from '../utils/mongoErrors';
import { LoginInput, RegisterInput } from '../validators/authValidators';

export interface SafeUserDTO {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: Date;
}

function toSafeUserDTO(user: IUser): SafeUserDTO {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}

const SALT_ROUNDS = 10;

export async function registerUser(input: RegisterInput): Promise<{ user: SafeUserDTO }> {
  const existing = await User.findOne({ email: input.email });
  if (existing) {
    throw new AppError(
      409,
      ErrorCodes.EMAIL_ALREADY_EXISTS,
      'An account with this email already exists'
    );
  }

  const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS);

  // Public registration always creates a regular user regardless of client input
  try {
    const created = await User.create({
      name: input.name,
      email: input.email,
      passwordHash,
      role: 'user',
    });

    return { user: toSafeUserDTO(created) };
  } catch (err) {
    if (isDuplicateKeyError(err)) {
      throw new AppError(
        409,
        ErrorCodes.EMAIL_ALREADY_EXISTS,
        'An account with this email already exists'
      );
    }
    throw err;
  }
}

export async function loginUser(
  input: LoginInput
): Promise<{ token: string; user: SafeUserDTO }> {
  const user = await User.findOne({ email: input.email });
  if (!user) {
    throw new AppError(401, ErrorCodes.INVALID_CREDENTIALS, 'Invalid email or password');
  }

  const isPasswordValid = await bcrypt.compare(input.password, user.passwordHash);
  if (!isPasswordValid) {
    throw new AppError(401, ErrorCodes.INVALID_CREDENTIALS, 'Invalid email or password');
  }

  const token = jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
      email: user.email,
    },
    env.JWT_SECRET,
    {
      expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
    }
  );

  return {
    token,
    user: toSafeUserDTO(user),
  };
}

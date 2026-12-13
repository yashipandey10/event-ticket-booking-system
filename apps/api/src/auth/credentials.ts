import bcrypt from 'bcrypt';
import { z } from 'zod';

export const credentials = z.strictObject({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z
    .string()
    .min(8)
    .refine((password) => Buffer.byteLength(password, 'utf8') <= 72, {
      message: 'Password must be at most 72 UTF-8 bytes',
    }),
});

export function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}

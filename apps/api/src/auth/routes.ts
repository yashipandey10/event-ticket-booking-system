import { Router } from 'express';
import { credentials, hashPassword } from './credentials';
import { isDuplicateUser, publicUser, type getUsers } from './user';

export function createAuthRouter(users: ReturnType<typeof getUsers>) {
  const router = Router();

  router.post('/register', async (req, res) => {
    const input = credentials.safeParse(req.body);

    if (!input.success) {
      res.status(400).json({
        error:
          'Provide a valid email and a password of at least 8 characters and at most 72 UTF-8 bytes, without extra fields',
      });
      return;
    }

    const { email, password } = input.data;
    try {
      await users.init();
      const user = await users.create({
        emailNormalized: email,
        passwordHash: await hashPassword(password),
        role: 'customer',
      });
      res.status(201).json({ user: publicUser(user) });
    } catch (error) {
      if (!isDuplicateUser(error)) throw error;
      res.status(409).json({ error: 'Email is already registered' });
    }
  });

  return router;
}

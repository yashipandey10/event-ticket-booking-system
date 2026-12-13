import { randomBytes } from 'node:crypto';
import bcrypt from 'bcrypt';
import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { credentials, hashPassword } from './credentials';
import { isDuplicateUser, publicUser, type getUsers } from './user';

const tokenLifetime = 15 * 60;
const dummyPasswordHash = hashPassword(randomBytes(32).toString('hex'));

export function createAuthRouter(
  users: ReturnType<typeof getUsers>,
  jwtSecret: string,
) {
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

  router.post('/login', async (req, res) => {
    const input = credentials.safeParse(req.body);

    if (!input.success) {
      res.status(400).json({ error: 'Provide a valid email and password' });
      return;
    }

    const { email, password } = input.data;
    const user = await users
      .findOne({ emailNormalized: email })
      .select('+passwordHash')
      .exec();
    const hash = user?.passwordHash ?? (await dummyPasswordHash);
    const matches = await bcrypt.compare(password, hash);

    if (!user || !matches) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    const account = publicUser(user);
    const token = jwt.sign({}, jwtSecret, {
      algorithm: 'HS256',
      subject: account.id,
      expiresIn: tokenLifetime,
    });
    res.set('Cache-Control', 'no-store').json({
      token,
      tokenType: 'Bearer',
      expiresIn: tokenLifetime,
      user: account,
    });
  });

  return router;
}

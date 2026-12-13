import express, { type ErrorRequestHandler } from 'express';
import type { Connection } from 'mongoose';
import { createAuthRouter } from './auth/routes';
import { getUsers } from './auth/user';

const handleError: ErrorRequestHandler = (error: unknown, _req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  if (typeof error === 'object' && error !== null && 'type' in error) {
    if (error.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Invalid JSON request body' });
      return;
    }
    if (error.type === 'entity.too.large') {
      res.status(413).json({ error: 'Request body is too large' });
      return;
    }
  }

  res.status(500).json({ error: 'Internal server error' });
};

export function createApp({
  connection,
  jwtSecret,
}: {
  connection: Connection;
  jwtSecret: string;
}) {
  const app = express();
  app.use(express.json());
  app.use('/api/auth', createAuthRouter(getUsers(connection), jwtSecret));
  app.use(handleError);
  return app;
}

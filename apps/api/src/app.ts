import express, { type ErrorRequestHandler } from 'express';
import type { Connection } from 'mongoose';
import { requireAuthentication } from './auth/authentication';
import { createAuthRouter } from './auth/routes';
import { getUsers } from './auth/user';
import { createBookingsRouter } from './bookings/routes';
import { createEventsRouter } from './events/routes';
import { HttpError } from './http/errors';

const handleError: ErrorRequestHandler = (error: unknown, _req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message });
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
  now = () => new Date(),
}: {
  connection: Connection;
  jwtSecret: string;
  now?: () => Date;
}) {
  const app = express();
  const users = getUsers(connection);
  const authenticate = requireAuthentication(users, jwtSecret);
  app.use(express.json());
  app.use('/api/auth', createAuthRouter(users, jwtSecret));
  app.use('/api/events', createEventsRouter(connection, authenticate, now));
  app.use('/api/bookings', createBookingsRouter(connection, authenticate, now));
  app.use(handleError);
  return app;
}

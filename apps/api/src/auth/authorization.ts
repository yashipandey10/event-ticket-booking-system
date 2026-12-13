import type { RequestHandler } from 'express';

export const requireAdmin: RequestHandler = (req, res, next) => {
  if (!req.auth) {
    res
      .set('WWW-Authenticate', 'Bearer')
      .status(401)
      .json({ error: 'Authentication required' });
    return;
  }

  if (req.auth.role !== 'admin') {
    res.status(403).json({ error: 'Administrator access required' });
    return;
  }

  next();
};

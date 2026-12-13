import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { isObjectIdOrHexString } from 'mongoose';
import { publicUser, type getUsers } from './user';

declare module 'express-serve-static-core' {
  interface Request {
    auth?: ReturnType<typeof publicUser>;
  }
}

function verifiedSubject(header: string | undefined, jwtSecret: string) {
  const token = header?.match(/^Bearer +(\S+)$/i)?.[1];
  if (!token) return undefined;

  try {
    const claims = jwt.verify(token, jwtSecret, { algorithms: ['HS256'] });
    if (
      typeof claims !== 'string' &&
      typeof claims.exp === 'number' &&
      typeof claims.sub === 'string' &&
      isObjectIdOrHexString(claims.sub)
    ) {
      return claims.sub;
    }
  } catch {
    return undefined;
  }
}

export function requireAuthentication(
  users: ReturnType<typeof getUsers>,
  jwtSecret: string,
): RequestHandler {
  return async (req, res, next) => {
    const subject = verifiedSubject(req.get('Authorization'), jwtSecret);
    const user = subject ? await users.findById(subject).exec() : null;

    if (!user) {
      res
        .set('WWW-Authenticate', 'Bearer')
        .status(401)
        .json({ error: 'Authentication required' });
      return;
    }

    req.auth = publicUser(user);
    next();
  };
}

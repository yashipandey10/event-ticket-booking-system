import { z, type ZodType } from 'zod';

export const objectId = z
  .string()
  .regex(/^[\da-f]{24}$/i, 'Invalid resource ID');

export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export function parseInput<T>(schema: ZodType<T>, input: unknown) {
  const result = schema.safeParse(input);
  if (!result.success) {
    const { path, message } = result.error.issues[0];
    throw new HttpError(
      400,
      path.length ? `${path.join('.')}: ${message}` : message,
    );
  }
  return result.data;
}

import { z } from 'zod';

export const mongoEnvironment = z.object({
  MONGODB_URI: z.string().regex(/^mongodb(?:\+srv)?:\/\/\S+$/),
});

const environment = mongoEnvironment.extend({
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  JWT_SECRET: z
    .string()
    .refine((secret) => Buffer.byteLength(secret, 'utf8') >= 32),
});

export function readEnvironment(source: NodeJS.ProcessEnv) {
  const result = environment.safeParse(source);

  if (!result.success) {
    const fields = result.error.issues.map((issue) => issue.path.join('.'));
    throw new Error(`Missing or invalid configuration: ${fields.join(', ')}`);
  }

  return result.data;
}

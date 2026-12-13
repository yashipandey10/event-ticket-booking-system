import { mongo, Schema, type Connection, type Types } from 'mongoose';

const roles = ['customer', 'admin'] as const;
export type Role = (typeof roles)[number];

const userSchema = new Schema(
  {
    emailNormalized: { type: String, required: true, unique: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: roles, required: true },
  },
  { timestamps: true },
);

export function getUsers(connection: Connection) {
  return connection.model('User', userSchema);
}

export function isDuplicateUser(error: unknown) {
  return error instanceof mongo.MongoServerError && error.code === 11000;
}

export function publicUser(user: {
  _id: Types.ObjectId;
  emailNormalized: string;
  role: Role;
}) {
  return {
    id: user._id.toHexString(),
    email: user.emailNormalized,
    role: user.role,
  };
}

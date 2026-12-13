import { MongoMemoryReplSet } from 'mongodb-memory-server-core';
import mongoose from 'mongoose';

export async function startTestDatabase() {
  const replicaSet = await MongoMemoryReplSet.create({
    binary: { version: process.env.MONGOMS_VERSION ?? '8.0.26' },
    replSet: { count: 1, ip: '127.0.0.1', storageEngine: 'wiredTiger' },
  });

  const connection = mongoose.createConnection();

  async function stop() {
    try {
      await connection.close();
    } finally {
      await replicaSet.stop();
    }
  }

  try {
    const uri = replicaSet.getUri('event_tickets_test');
    await connection.openUri(uri);
    return { connection, uri, stop };
  } catch (error) {
    await stop();
    throw error;
  }
}

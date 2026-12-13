import mongoose from 'mongoose';
import { createApp } from './app';
import { readEnvironment } from './config/env';

async function startServer() {
  const {
    PORT: port,
    MONGODB_URI: mongoUri,
    JWT_SECRET: jwtSecret,
  } = readEnvironment(process.env);

  try {
    await mongoose.connect(mongoUri);
  } catch {
    throw new Error(
      'Could not connect to MongoDB. Check MONGODB_URI and database availability.',
    );
  }

  createApp({ connection: mongoose.connection, jwtSecret }).listen(
    port,
    (error) => {
      if (error) {
        console.error(`Could not listen on port ${port}: ${error.message}`);
        process.exitCode = 1;
        void mongoose.disconnect();
        return;
      }

      console.log(`API listening on port ${port}`);
    },
  );
}

startServer().catch((error: unknown) => {
  console.error(
    error instanceof Error ? error.message : 'Could not start the API.',
  );
  process.exitCode = 1;
});

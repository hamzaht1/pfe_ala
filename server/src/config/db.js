import mongoose from 'mongoose';

import logger from './logger.js';

mongoose.set('strictQuery', true);

/**
 * Connexion MongoDB.
 * - En dev : log l'erreur mais laisse le serveur démarrer (utile pour ne pas
 *   bloquer si Mongo vient de s'éteindre).
 * - En prod : on sort du process (Railway relancera le container).
 */
export async function connectDB() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    logger.warn('MONGODB_URI not set — database features disabled');
    return null;
  }

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
    });
    logger.info(`MongoDB connected (${mongoose.connection.host}/${mongoose.connection.name})`);

    mongoose.connection.on('disconnected', () => {
      logger.warn('MongoDB disconnected');
    });
    mongoose.connection.on('reconnected', () => {
      logger.info('MongoDB reconnected');
    });

    return mongoose.connection;
  } catch (err) {
    logger.error(`MongoDB connection failed: ${err.message}`);
    if (process.env.NODE_ENV === 'production') {
      process.exit(1);
    }
    return null;
  }
}

export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    logger.info('MongoDB disconnected cleanly');
  }
}

import mongoose from 'mongoose';

import logger from './logger.js';

/**
 * Connexion MongoDB — sera utilisée à partir de M2.
 * Ne lance pas d'erreur fatale en M1 si MONGODB_URI absent (on peut tester le /health sans DB).
 */
export async function connectDB() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    logger.warn('MONGODB_URI not set — skipping DB connection (ok for M1)');
    return null;
  }
  try {
    await mongoose.connect(uri);
    logger.info('MongoDB connected');
    return mongoose.connection;
  } catch (err) {
    logger.error(`MongoDB connection failed: ${err.message}`);
    throw err;
  }
}

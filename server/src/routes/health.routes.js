import axios from 'axios';
import { Router } from 'express';
import mongoose from 'mongoose';

const router = Router();

/**
 * GET /api/health
 * Vérifie l'état des 3 services : Node (self), MongoDB, FastAPI.
 */
router.get('/', async (req, res) => {
  const startedAt = Date.now();

  // MongoDB
  const dbState = mongoose.connection.readyState; // 0=disconnected, 1=connected, 2=connecting
  const mongoStatus =
    dbState === 1 ? 'connected' : dbState === 2 ? 'connecting' : 'disconnected';

  // FastAPI
  let aiStatus = 'unreachable';
  let aiDetail = null;
  try {
    const url = `${process.env.AI_SERVICES_URL || 'http://localhost:8000'}/health`;
    const { data } = await axios.get(url, { timeout: 2000 });
    aiStatus = 'connected';
    aiDetail = data;
  } catch (err) {
    aiDetail = { error: err.code || err.message };
  }

  res.json({
    service: 'pfe-formation-server',
    status: 'ok',
    uptime_s: Math.round(process.uptime()),
    node_env: process.env.NODE_ENV || 'development',
    dependencies: {
      mongodb: { status: mongoStatus },
      ai_services: { status: aiStatus, detail: aiDetail },
    },
    response_time_ms: Date.now() - startedAt,
  });
});

export default router;

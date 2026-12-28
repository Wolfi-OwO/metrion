import express, { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { config } from '../config/index.js';
import { clearChat, getChat, postAnswer, postMessage } from '../handlers/assistant.handlers.js';
import { asyncHandler } from '../middlewares/error.js';
import { resolveProjectIds } from '../middlewares/project-scope.js';
import { requireSession } from '../middlewares/require-session.js';
import { validateBody, validateParams } from '../middlewares/validate.js';
import { answerSchema, messageSchema } from '../schemas/assistant.schemas.js';

/** The assistant: session-scoped like the threshold routes, and rate limited per account because each answer costs CPU. */
export const assistantRouter = Router();

const scope = [asyncHandler(requireSession), asyncHandler(resolveProjectIds)];

const perAccount = rateLimit({
  windowMs: 60_000,
  limit: config.llm.rateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.userId ?? 'anonymous',
  validate: { keyGeneratorIpFallback: false },
});

// A non-numeric id reached the database as NaN and came back as a 500.
const actionParams = z.object({
  messageId: z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  index: z.coerce.number().int().min(0).max(100),
});

assistantRouter.get('/api/v1/assistant', ...scope, asyncHandler(getChat));
assistantRouter.post(
  '/api/v1/assistant',
  ...scope,
  perAccount,
  express.json({ limit: '16kb' }),
  validateBody(messageSchema),
  asyncHandler(postMessage),
);
assistantRouter.post(
  '/api/v1/assistant/messages/:messageId/actions/:index',
  validateParams(actionParams),
  ...scope,
  express.json({ limit: '2kb' }),
  validateBody(answerSchema),
  asyncHandler(postAnswer),
);
assistantRouter.delete('/api/v1/assistant', ...scope, asyncHandler(clearChat));

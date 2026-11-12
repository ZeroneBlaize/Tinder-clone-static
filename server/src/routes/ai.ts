import { Router } from 'express';
import { z } from 'zod';
import { analyzeWlahPrompt, checkUserText } from '../guardrails/contentGuard.js';
import { writeLimiter } from '../guardrails/rateLimiters.js';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

const promptCoachSchema = z.object({
  question: z.string().trim().max(120).optional().default(''),
  answer: z.string().trim().min(2, 'Type at least a few words to check.').max(320),
});

export function createAiRouter(): Router {
  const router = Router();

  router.post(
    '/prompt-coach',
    requireAuth,
    writeLimiter,
    validateBody(promptCoachSchema),
    (req, res) => {
      const { question, answer } = req.body as z.infer<typeof promptCoachSchema>;
      const safety = checkUserText(answer, 'Prompt draft', 320);
      if (!safety.ok) {
        res.status(400).json({ error: safety.reason });
        return;
      }
      const audit = analyzeWlahPrompt(safety.sanitized, question);
      res.json(audit);
    },
  );

  return router;
}

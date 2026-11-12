import rateLimit from 'express-rate-limit';

const isTestEnv = () => process.env.NODE_ENV === 'test';

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: isTestEnv,
  message: { error: 'Too many sign-in attempts. Wait a few minutes and try again.' },
});

export const writeLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: isTestEnv,
  message: { error: 'You are moving a little fast. Pause for a moment and retry.' },
});

export const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 180,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: isTestEnv,
  message: { error: 'Rate limit reached. Try again in a minute.' },
});

import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import {
  CURATED_PROMPTS,
  type StoreRepository,
  toPublicProfile,
  type UserRecord,
} from '../db/index.js';
import { checkUserText } from '../guardrails/contentGuard.js';
import { authLimiter } from '../guardrails/rateLimiters.js';
import { type AuthedRequest, requireAuth, signAuthToken } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

const registerSchema = z.object({
  handle: z
    .string()
    .trim()
    .min(3, 'Handle must be at least 3 characters.')
    .max(24, 'Handle must be 24 characters or fewer.')
    .regex(/^[a-zA-Z0-9_]+$/, 'Handle can only use letters, numbers, and underscores.'),
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(100),
  displayName: z.string().trim().min(2, 'Enter your first name.').max(40),
  age: z.coerce.number().int().min(18, 'You must be at least 18.').max(99),
  city: z.string().trim().min(2, 'Enter your city.').max(50),
  neighborhood: z.string().trim().max(50).optional().default('Central'),
  jobTitle: z.string().trim().max(80).optional().default('Member'),
  intent: z
    .enum(['Long-term relationship', 'Intentional dating', 'Figuring out dating goals'])
    .optional()
    .default('Intentional dating'),
});

const loginSchema = z.object({
  identifier: z.string().trim().min(2, 'Enter your email or handle.'),
  password: z.string().min(1, 'Enter your password.'),
});

async function refreshWeeklyRosesIfDue(
  store: StoreRepository,
  user: UserRecord,
): Promise<UserRecord> {
  if (Date.now() < Date.parse(user.roseResetAt)) {
    return user;
  }
  const nextWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  const updated = await store.updateUser(user.id, {
    rosesRemaining: Math.max(user.rosesRemaining, 2),
    roseResetAt: nextWeek,
  });
  return updated ?? user;
}

export function createAuthRouter(store: StoreRepository): Router {
  const router = Router();

  router.post(
    '/register',
    authLimiter,
    validateBody(registerSchema),
    async (req, res) => {
      const body = req.body as z.infer<typeof registerSchema>;

      for (const [label, value] of [
        ['Display name', body.displayName],
        ['City', body.city],
        ['Neighborhood', body.neighborhood],
        ['Job title', body.jobTitle],
      ] as const) {
        const guard = checkUserText(value, label, 80);
        if (!guard.ok) {
          res.status(400).json({ error: guard.reason });
          return;
        }
      }

      const existingEmail = await store.getUserByEmail(body.email.toLowerCase());
      if (existingEmail) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }

      const existingHandle = await store.getUserByHandle(body.handle.toLowerCase());
      if (existingHandle) {
        res.status(409).json({ error: 'That handle is already taken.' });
        return;
      }

      const id = `usr-${crypto.randomUUID().slice(0, 8)}`;
      const passwordHash = await bcrypt.hash(body.password, 10);
      const nextWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

      const newUser: UserRecord = {
        id,
        handle: body.handle.toLowerCase(),
        email: body.email.toLowerCase(),
        passwordHash,
        displayName: checkUserText(body.displayName, 'Display name', 40).sanitized,
        age: body.age,
        city: checkUserText(body.city, 'City', 50).sanitized,
        neighborhood: checkUserText(body.neighborhood, 'Neighborhood', 50).sanitized || 'Central',
        jobTitle: checkUserText(body.jobTitle, 'Job title', 80).sanitized || 'Member',
        education: 'Self-taught',
        height: '5 ft 7 in',
        intent: body.intent,
        dealbreakers: {
          minAge: Math.max(18, body.age - 6),
          maxAge: Math.min(99, body.age + 7),
          sameCityOnly: false,
          preferredIntent: 'Any',
        },
        rosesRemaining: 2,
        roseResetAt: nextWeek,
        standoutEligible: false,
        photos: [],
        prompts: [
          {
            id: `pr-${id}-1`,
            question: CURATED_PROMPTS[0],
            answer: 'Slow coffee before opening the laptop, then a walk without headphones.',
          },
          {
            id: `pr-${id}-2`,
            question: CURATED_PROMPTS[2],
            answer: 'Being specific about what makes you laugh and showing up on time.',
          },
          {
            id: `pr-${id}-3`,
            question: CURATED_PROMPTS[5],
            answer: 'Browsing an independent bookstore and splitting street snacks outside.',
          },
        ],
        createdAt: new Date().toISOString(),
      };

      const saved = await store.createUser(newUser);
      const token = signAuthToken({ userId: saved.id, handle: saved.handle });
      res.status(201).json({ token, user: toPublicProfile(saved) });
    },
  );

  router.post('/login', authLimiter, validateBody(loginSchema), async (req, res) => {
    const { identifier, password } = req.body as z.infer<typeof loginSchema>;
    const normalized = identifier.trim().replace(/^@/, '').toLowerCase();

    const user = normalized.includes('@')
      ? await store.getUserByEmail(normalized)
      : await store.getUserByHandle(normalized);

    if (!user) {
      res.status(401).json({ error: 'Incorrect credentials. Check your handle or password.' });
      return;
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: 'Incorrect credentials. Check your handle or password.' });
      return;
    }

    const refreshed = await refreshWeeklyRosesIfDue(store, user);
    const token = signAuthToken({ userId: refreshed.id, handle: refreshed.handle });
    res.json({ token, user: toPublicProfile(refreshed) });
  });

  router.get('/me', requireAuth, async (req: AuthedRequest, res) => {
    const user = await store.getUserById(req.auth!.userId);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    const refreshed = await refreshWeeklyRosesIfDue(store, user);
    res.json({ user: toPublicProfile(refreshed) });
  });

  return router;
}

import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { Router } from 'express';
import { z } from 'zod';
import {
  CURATED_PROMPTS,
  type StoreRepository,
  toPublicProfile,
  type UserRecord,
} from '../db/index.js';
import { checkUserText } from '../guardrails/contentGuard.js';
import { writeLimiter } from '../guardrails/rateLimiters.js';
import { detectImageMagicBytes, memoryImageUpload } from '../guardrails/uploadGuard.js';
import { type AuthedRequest, requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

const updateProfileSchema = z.object({
  displayName: z.string().trim().min(2).max(40).optional(),
  age: z.coerce.number().int().min(18).max(99).optional(),
  city: z.string().trim().min(2).max(50).optional(),
  neighborhood: z.string().trim().min(2).max(50).optional(),
  jobTitle: z.string().trim().min(2).max(80).optional(),
  education: z.string().trim().min(2).max(80).optional(),
  height: z.string().trim().min(2).max(24).optional(),
  intent: z
    .enum(['Long-term relationship', 'Intentional dating', 'Figuring out dating goals'])
    .optional(),
  dealbreakers: z
    .object({
      minAge: z.coerce.number().int().min(18).max(99),
      maxAge: z.coerce.number().int().min(18).max(99),
      sameCityOnly: z.boolean(),
      preferredIntent: z.enum([
        'Any',
        'Long-term relationship',
        'Intentional dating',
        'Figuring out dating goals',
      ]),
    })
    .optional(),
  prompts: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(60),
        question: z.string().trim().min(4).max(120),
        answer: z.string().trim().min(6, 'Prompt answer needs at least 6 characters.').max(260),
      }),
    )
    .min(1)
    .max(3)
    .optional(),
});

function matchesDealbreakers(viewer: UserRecord, candidate: UserRecord): boolean {
  const { minAge, maxAge, sameCityOnly, preferredIntent } = viewer.dealbreakers;
  if (candidate.age < minAge || candidate.age > maxAge) return false;
  if (sameCityOnly && candidate.city.toLowerCase() !== viewer.city.toLowerCase()) return false;
  if (preferredIntent !== 'Any' && candidate.intent !== preferredIntent) return false;
  return true;
}

export function createProfilesRouter(store: StoreRepository, uploadsDir: string): Router {
  const router = Router();

  router.get('/prompts-bank', (_req, res) => {
    res.json({ prompts: CURATED_PROMPTS });
  });

  router.get('/discover', requireAuth, async (req: AuthedRequest, res) => {
    const me = await store.getUserById(req.auth!.userId);
    if (!me) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }

    const ignoreDealbreakers = req.query.ignoreDealbreakers === 'true';
    const [allUsers, mySent, incoming, myMatches] = await Promise.all([
      store.listAllUsers(),
      store.listInteractionsFrom(me.id),
      store.listIncomingInteractions(me.id),
      store.listMatchesForUser(me.id),
    ]);

    const actedUserIds = new Set(mySent.map((item) => item.toUserId));
    const inboundUserIds = new Set(incoming.map((item) => item.fromUserId));
    const matchedUserIds = new Set(
      myMatches.flatMap((m) => m.participantIds).filter((id) => id !== me.id),
    );

    const candidates = allUsers
      .filter((u) => {
        if (u.id === me.id) return false;
        if (actedUserIds.has(u.id)) return false;
        if (matchedUserIds.has(u.id)) return false;
        // Keep inbound Likes/Roses focused in the Likes inbox unless user ignores filters.
        if (!ignoreDealbreakers && inboundUserIds.has(u.id)) return false;
        if (!ignoreDealbreakers && !matchesDealbreakers(me, u)) return false;
        return true;
      })
      .map(toPublicProfile);

    res.json({
      profiles: candidates,
      dealbreakers: me.dealbreakers,
    });
  });

  router.get('/standouts', requireAuth, async (req: AuthedRequest, res) => {
    const me = await store.getUserById(req.auth!.userId);
    if (!me) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }

    const [allUsers, myMatches] = await Promise.all([
      store.listAllUsers(),
      store.listMatchesForUser(me.id),
    ]);

    const matchedUserIds = new Set(
      myMatches.flatMap((m) => m.participantIds).filter((id) => id !== me.id),
    );

    const standouts = allUsers
      .filter((u) => u.id !== me.id && u.standoutEligible && !matchedUserIds.has(u.id))
      .map(toPublicProfile);

    res.json({
      standouts,
      rosesRemaining: me.rosesRemaining,
      roseResetAt: me.roseResetAt,
    });
  });

  router.patch(
    '/me',
    requireAuth,
    writeLimiter,
    validateBody(updateProfileSchema),
    async (req: AuthedRequest, res) => {
      const me = await store.getUserById(req.auth!.userId);
      if (!me) {
        res.status(404).json({ error: 'Account not found.' });
        return;
      }

      const body = req.body as z.infer<typeof updateProfileSchema>;

      if (body.dealbreakers && body.dealbreakers.minAge > body.dealbreakers.maxAge) {
        res.status(400).json({ error: 'Minimum age cannot exceed maximum age.' });
        return;
      }

      const patch: Partial<UserRecord> = {};

      for (const key of [
        'displayName',
        'city',
        'neighborhood',
        'jobTitle',
        'education',
        'height',
      ] as const) {
        const raw = body[key];
        if (raw !== undefined) {
          const check = checkUserText(raw, key, 80);
          if (!check.ok) {
            res.status(400).json({ error: check.reason });
            return;
          }
          patch[key] = check.sanitized;
        }
      }

      if (body.age !== undefined) patch.age = body.age;
      if (body.intent !== undefined) patch.intent = body.intent;
      if (body.dealbreakers !== undefined) patch.dealbreakers = body.dealbreakers;

      if (body.prompts) {
        const cleanedPrompts = [];
        for (const item of body.prompts) {
          const qCheck = checkUserText(item.question, 'Prompt question', 120);
          const aCheck = checkUserText(item.answer, 'Prompt answer', 260);
          if (!qCheck.ok || !aCheck.ok) {
            res.status(400).json({ error: qCheck.reason ?? aCheck.reason });
            return;
          }
          cleanedPrompts.push({
            id: item.id,
            question: qCheck.sanitized,
            answer: aCheck.sanitized,
          });
        }
        patch.prompts = cleanedPrompts;
      }

      const updated = await store.updateUser(me.id, patch);
      if (!updated) {
        res.status(404).json({ error: 'Account not found.' });
        return;
      }
      res.json({ user: toPublicProfile(updated) });
    },
  );

  router.post(
    '/me/photos',
    requireAuth,
    writeLimiter,
    memoryImageUpload.single('photo'),
    async (req: AuthedRequest, res) => {
      const me = await store.getUserById(req.auth!.userId);
      if (!me) {
        res.status(404).json({ error: 'Account not found.' });
        return;
      }

      if (me.photos.length >= 6) {
        res.status(400).json({ error: 'Profiles hold up to 6 photos. Remove one first.' });
        return;
      }

      if (!req.file) {
        res.status(400).json({ error: 'Select a JPEG, PNG, or WebP photo to upload.' });
        return;
      }

      const magic = detectImageMagicBytes(req.file.buffer);
      if (!magic.ok || !magic.extension) {
        res.status(400).json({ error: magic.reason ?? 'Invalid image file.' });
        return;
      }

      const captionRaw = typeof req.body?.caption === 'string' ? req.body.caption : '';
      const captionCheck = checkUserText(captionRaw, 'Photo caption', 120);
      if (!captionCheck.ok) {
        res.status(400).json({ error: captionCheck.reason });
        return;
      }

      await fs.mkdir(uploadsDir, { recursive: true });
      const filename = `${me.id}-${crypto.randomUUID().slice(0, 8)}.${magic.extension}`;
      const diskPath = path.join(uploadsDir, filename);
      await fs.writeFile(diskPath, req.file.buffer);

      const photoItem = {
        id: `ph-${crypto.randomUUID().slice(0, 8)}`,
        url: `/uploads/${filename}`,
        caption: captionCheck.sanitized || 'Added from studio gallery',
      };

      const updated = await store.updateUser(me.id, {
        photos: [...me.photos, photoItem],
      });

      res.status(201).json({ photo: photoItem, user: updated ? toPublicProfile(updated) : null });
    },
  );

  router.delete('/me/photos/:photoId', requireAuth, writeLimiter, async (req: AuthedRequest, res) => {
    const me = await store.getUserById(req.auth!.userId);
    if (!me) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }

    const target = me.photos.find((p) => p.id === req.params.photoId);
    if (!target) {
      res.status(404).json({ error: 'Photo not found on your profile.' });
      return;
    }

    if (target.url.startsWith('/uploads/')) {
      const safeName = path.basename(target.url);
      const diskPath = path.join(uploadsDir, safeName);
      await fs.rm(diskPath, { force: true }).catch(() => undefined);
    }

    const remaining = me.photos.filter((p) => p.id !== target.id);
    const updated = await store.updateUser(me.id, { photos: remaining });
    res.json({ user: updated ? toPublicProfile(updated) : null });
  });

  return router;
}

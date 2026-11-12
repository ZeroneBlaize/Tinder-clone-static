import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import {
  CONVERSATION_NUDGES,
  type InteractionRecord,
  type MatchRecord,
  type StoreRepository,
  toPublicProfile,
  type UserRecord,
} from '../db/index.js';
import { checkUserText } from '../guardrails/contentGuard.js';
import { writeLimiter } from '../guardrails/rateLimiters.js';
import { type AuthedRequest, requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

const interactionSchema = z.object({
  toUserId: z.string().trim().min(1),
  targetItemId: z.string().trim().optional().default('profile'),
  kind: z.enum(['like', 'rose', 'pass']),
  comment: z.string().trim().max(260).optional().default(''),
});

const respondLikeSchema = z.object({
  action: z.enum(['match', 'dismiss']),
  replyText: z.string().trim().max(320).optional().default(''),
});

const sendMessageSchema = z.object({
  text: z.string().trim().min(1, 'Write a message before sending.').max(500),
});

const weMetSchema = z.object({
  metInPerson: z.boolean(),
  wouldSeeAgain: z.boolean().optional().default(true),
  feedbackNote: z.string().trim().max(240).optional().default(''),
});

const reportSchema = z.object({
  targetUserId: z.string().trim().min(1),
  reason: z.string().trim().min(3).max(80),
  details: z.string().trim().max(400).optional().default(''),
});

function resolveTargetNode(
  targetUser: UserRecord,
  targetItemId: string,
): { itemType: 'photo' | 'prompt'; question: string; snippet: string } | null {
  const prompt = targetUser.prompts.find((p) => p.id === targetItemId);
  if (prompt) {
    return {
      itemType: 'prompt',
      question: prompt.question,
      snippet: prompt.answer,
    };
  }
  const photo = targetUser.photos.find((p) => p.id === targetItemId);
  if (photo) {
    return {
      itemType: 'photo',
      question: 'Photo caption',
      snippet: photo.caption || `${targetUser.displayName}'s portrait`,
    };
  }
  return null;
}

export function createInteractionsRouter(store: StoreRepository): Router {
  const router = Router();

  router.post(
    '/',
    requireAuth,
    writeLimiter,
    validateBody(interactionSchema),
    async (req: AuthedRequest, res) => {
      const me = await store.getUserById(req.auth!.userId);
      if (!me) {
        res.status(404).json({ error: 'Account not found.' });
        return;
      }

      const body = req.body as z.infer<typeof interactionSchema>;
      if (body.toUserId === me.id) {
        res.status(400).json({ error: 'You cannot interact with your own profile.' });
        return;
      }

      const targetUser = await store.getUserById(body.toUserId);
      if (!targetUser) {
        res.status(404).json({ error: 'Member profile not found.' });
        return;
      }

      const commentGuard = checkUserText(body.comment, 'Match note', 260);
      if (!commentGuard.ok) {
        res.status(400).json({ error: commentGuard.reason });
        return;
      }

      if (body.kind === 'pass') {
        const passRecord: InteractionRecord = {
          id: `int-${crypto.randomUUID().slice(0, 8)}`,
          fromUserId: me.id,
          toUserId: targetUser.id,
          targetItemId: body.targetItemId || 'profile',
          targetItemType: 'prompt',
          targetQuestion: 'Passed',
          targetSnippet: '',
          kind: 'pass',
          comment: '',
          status: 'dismissed',
          createdAt: new Date().toISOString(),
        };
        await store.createInteraction(passRecord);
        res.json({ status: 'passed', rosesRemaining: me.rosesRemaining });
        return;
      }

      // Enforce Hinge response-first architecture: every Like or Rose MUST point to a photo or prompt node.
      const resolvedNode = resolveTargetNode(targetUser, body.targetItemId);
      if (!resolvedNode) {
        res.status(400).json({
          error: 'Select a specific photo or prompt answer on the profile to like or send a Rose.',
        });
        return;
      }

      let remainingRoses = me.rosesRemaining;
      if (body.kind === 'rose') {
        if (me.rosesRemaining <= 0) {
          res.status(400).json({
            error: 'No weekly Roses left. Send a regular Like with a note or wait for your reset.',
          });
          return;
        }
        remainingRoses = me.rosesRemaining - 1;
        await store.updateUser(me.id, { rosesRemaining: remainingRoses });
      }

      const now = new Date().toISOString();

      // Check if target user already sent a pending Like or Rose to me.
      const mutualPending = await store.findPendingMutualInteraction(targetUser.id, me.id);
      if (mutualPending) {
        await store.updateInteraction(mutualPending.id, { status: 'matched' });
        const match: MatchRecord = {
          id: `mt-${crypto.randomUUID().slice(0, 8)}`,
          participantIds: [me.id, targetUser.id],
          originTargetItemId: resolvedNode.itemType === 'prompt' ? body.targetItemId : mutualPending.targetItemId,
          originTargetType: resolvedNode.itemType,
          originQuestion: resolvedNode.question,
          originSnippet: resolvedNode.snippet,
          originComment: commentGuard.sanitized || mutualPending.comment,
          originKind: body.kind === 'rose' || mutualPending.kind === 'rose' ? 'rose' : 'like',
          createdAt: now,
          lastMessageAt: now,
          weMetSubmittedBy: [],
        };
        await store.createMatch(match);

        if (mutualPending.comment) {
          await store.createMessage({
            id: `msg-${crypto.randomUUID().slice(0, 8)}`,
            matchId: match.id,
            senderId: targetUser.id,
            text: mutualPending.comment,
            createdAt: now,
          });
        }
        if (commentGuard.sanitized) {
          await store.createMessage({
            id: `msg-${crypto.randomUUID().slice(0, 8)}`,
            matchId: match.id,
            senderId: me.id,
            text: commentGuard.sanitized,
            createdAt: new Date(Date.now() + 100).toISOString(),
          });
        }

        res.status(201).json({
          status: 'matched',
          match,
          partner: toPublicProfile(targetUser),
          rosesRemaining: remainingRoses,
        });
        return;
      }

      const interaction: InteractionRecord = {
        id: `int-${crypto.randomUUID().slice(0, 8)}`,
        fromUserId: me.id,
        toUserId: targetUser.id,
        targetItemId: body.targetItemId,
        targetItemType: resolvedNode.itemType,
        targetQuestion: resolvedNode.question,
        targetSnippet: resolvedNode.snippet,
        kind: body.kind,
        comment: commentGuard.sanitized,
        status: 'pending',
        createdAt: now,
      };

      await store.createInteraction(interaction);
      res.status(201).json({
        status: 'sent',
        interaction,
        rosesRemaining: remainingRoses,
      });
    },
  );

  router.get('/likes', requireAuth, async (req: AuthedRequest, res) => {
    const incoming = await store.listIncomingInteractions(req.auth!.userId);
    const enriched = await Promise.all(
      incoming.map(async (item) => {
        const sender = await store.getUserById(item.fromUserId);
        return {
          interaction: item,
          fromProfile: sender ? toPublicProfile(sender) : null,
        };
      }),
    );
    res.json({ likes: enriched.filter((entry) => entry.fromProfile !== null) });
  });

  router.post(
    '/likes/:id/respond',
    requireAuth,
    writeLimiter,
    validateBody(respondLikeSchema),
    async (req: AuthedRequest, res) => {
      const interaction = await store.getInteractionById(String(req.params.id));
      if (!interaction || interaction.toUserId !== req.auth!.userId) {
        res.status(404).json({ error: 'Incoming like not found.' });
        return;
      }
      if (interaction.status !== 'pending') {
        res.status(400).json({ error: 'This incoming note was already handled.' });
        return;
      }

      const body = req.body as z.infer<typeof respondLikeSchema>;
      if (body.action === 'dismiss') {
        await store.updateInteraction(interaction.id, { status: 'dismissed' });
        res.json({ status: 'dismissed' });
        return;
      }

      const replyGuard = checkUserText(body.replyText, 'Reply message', 320);
      if (!replyGuard.ok) {
        res.status(400).json({ error: replyGuard.reason });
        return;
      }

      await store.updateInteraction(interaction.id, { status: 'matched' });
      const sender = await store.getUserById(interaction.fromUserId);
      const now = new Date().toISOString();

      const match: MatchRecord = {
        id: `mt-${crypto.randomUUID().slice(0, 8)}`,
        participantIds: [interaction.fromUserId, interaction.toUserId],
        originTargetItemId: interaction.targetItemId,
        originTargetType: interaction.targetItemType,
        originQuestion: interaction.targetQuestion,
        originSnippet: interaction.targetSnippet,
        originComment: interaction.comment,
        originKind: interaction.kind === 'rose' ? 'rose' : 'like',
        createdAt: now,
        lastMessageAt: now,
        weMetSubmittedBy: [],
      };
      await store.createMatch(match);

      if (interaction.comment) {
        await store.createMessage({
          id: `msg-${crypto.randomUUID().slice(0, 8)}`,
          matchId: match.id,
          senderId: interaction.fromUserId,
          text: interaction.comment,
          createdAt: now,
        });
      }
      if (replyGuard.sanitized) {
        await store.createMessage({
          id: `msg-${crypto.randomUUID().slice(0, 8)}`,
          matchId: match.id,
          senderId: req.auth!.userId,
          text: replyGuard.sanitized,
          createdAt: new Date(Date.now() + 100).toISOString(),
        });
      }

      res.status(201).json({
        status: 'matched',
        match,
        partner: sender ? toPublicProfile(sender) : null,
      });
    },
  );

  router.get('/matches', requireAuth, async (req: AuthedRequest, res) => {
    const userId = req.auth!.userId;
    const matches = await store.listMatchesForUser(userId);
    const results = await Promise.all(
      matches.map(async (match) => {
        const partnerId = match.participantIds.find((id) => id !== userId) ?? userId;
        const [partner, messages] = await Promise.all([
          store.getUserById(partnerId),
          store.listMessagesForMatch(match.id),
        ]);
        const lastMessage = messages[messages.length - 1] ?? null;
        const yourTurn = lastMessage ? lastMessage.senderId !== userId : true;
        return {
          match,
          partner: partner ? toPublicProfile(partner) : null,
          lastMessage,
          messagesCount: messages.length,
          yourTurn,
        };
      }),
    );

    res.json({ matches: results.filter((entry) => entry.partner !== null) });
  });

  router.get('/matches/:matchId/messages', requireAuth, async (req: AuthedRequest, res) => {
    const userId = req.auth!.userId;
    const match = await store.getMatchById(String(req.params.matchId));
    if (!match || !match.participantIds.includes(userId)) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }

    const partnerId = match.participantIds.find((id) => id !== userId) ?? userId;
    const [partner, messages, checkIns] = await Promise.all([
      store.getUserById(partnerId),
      store.listMessagesForMatch(match.id),
      store.listDateCheckInsForMatch(match.id),
    ]);

    res.json({
      match,
      partner: partner ? toPublicProfile(partner) : null,
      messages,
      checkIns,
      nudges: CONVERSATION_NUDGES,
    });
  });

  router.post(
    '/matches/:matchId/messages',
    requireAuth,
    writeLimiter,
    validateBody(sendMessageSchema),
    async (req: AuthedRequest, res) => {
      const userId = req.auth!.userId;
      const match = await store.getMatchById(String(req.params.matchId));
      if (!match || !match.participantIds.includes(userId)) {
        res.status(404).json({ error: 'Conversation not found.' });
        return;
      }

      const body = req.body as z.infer<typeof sendMessageSchema>;
      const check = checkUserText(body.text, 'Message', 500);
      if (!check.ok || !check.sanitized) {
        res.status(400).json({ error: check.reason ?? 'Message cannot be empty.' });
        return;
      }

      const now = new Date().toISOString();
      const message = await store.createMessage({
        id: `msg-${crypto.randomUUID().slice(0, 8)}`,
        matchId: match.id,
        senderId: userId,
        text: check.sanitized,
        createdAt: now,
      });
      await store.updateMatch(match.id, { lastMessageAt: now });

      res.status(201).json({ message });
    },
  );

  router.post(
    '/matches/:matchId/we-met',
    requireAuth,
    writeLimiter,
    validateBody(weMetSchema),
    async (req: AuthedRequest, res) => {
      const userId = req.auth!.userId;
      const match = await store.getMatchById(String(req.params.matchId));
      if (!match || !match.participantIds.includes(userId)) {
        res.status(404).json({ error: 'Conversation not found.' });
        return;
      }

      const body = req.body as z.infer<typeof weMetSchema>;
      const noteCheck = checkUserText(body.feedbackNote, 'Date check-in note', 240);
      if (!noteCheck.ok) {
        res.status(400).json({ error: noteCheck.reason });
        return;
      }

      const checkIn = await store.createDateCheckIn({
        id: `dci-${crypto.randomUUID().slice(0, 8)}`,
        matchId: match.id,
        userId,
        metInPerson: body.metInPerson,
        wouldSeeAgain: body.wouldSeeAgain,
        feedbackNote: noteCheck.sanitized,
        createdAt: new Date().toISOString(),
      });

      const updatedSubmitted = Array.from(new Set([...match.weMetSubmittedBy, userId]));
      const updatedMatch = await store.updateMatch(match.id, {
        weMetSubmittedBy: updatedSubmitted,
      });

      res.status(201).json({ checkIn, match: updatedMatch });
    },
  );

  router.post(
    '/report',
    requireAuth,
    writeLimiter,
    validateBody(reportSchema),
    async (req: AuthedRequest, res) => {
      const body = req.body as z.infer<typeof reportSchema>;
      const reasonCheck = checkUserText(body.reason, 'Report reason', 80);
      const detailsCheck = checkUserText(body.details, 'Report details', 400);
      if (!reasonCheck.ok || !detailsCheck.ok) {
        res.status(400).json({ error: reasonCheck.reason ?? detailsCheck.reason });
        return;
      }

      const report = await store.createReport({
        id: `rep-${crypto.randomUUID().slice(0, 8)}`,
        reporterId: req.auth!.userId,
        targetUserId: body.targetUserId,
        reason: reasonCheck.sanitized,
        details: detailsCheck.sanitized,
        createdAt: new Date().toISOString(),
      });

      res.status(201).json({ ok: true, reportId: report.id });
    },
  );

  return router;
}

import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { seedDatabaseIfEmpty } from '../src/db/seed.js';
import { SqliteStore } from '../src/db/sqliteStore.js';

describe('Kindred Hinge-model API integration', () => {
  let store: SqliteStore;
  let app: ReturnType<typeof createApp>;
  let tmpUploads: string;
  let nehaToken = '';

  beforeAll(async () => {
    tmpUploads = await fs.mkdtemp(path.join(os.tmpdir(), 'kindred-uploads-'));
    store = new SqliteStore(':memory:');
    await store.init();
    await seedDatabaseIfEmpty(store);
    app = createApp(store, tmpUploads);
  });

  afterAll(async () => {
    await store.close();
    await fs.rm(tmpUploads, { recursive: true, force: true });
  });

  it('responds cleanly on /api/health', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.service).toBe('kindred-api');
  });

  it('logs into seeded @neha_kapoor and enforces response-first targeted likes', async () => {
    const login = await request(app).post('/api/auth/login').send({
      identifier: '@neha_kapoor',
      password: 'KindredDemo!2026',
    });
    expect(login.status).toBe(200);
    expect(login.body.user.handle).toBe('neha_kapoor');
    expect(login.body.user.rosesRemaining).toBe(2);
    nehaToken = login.body.token as string;

    const discover = await request(app)
      .get('/api/profiles/discover')
      .set('Authorization', `Bearer ${nehaToken}`);
    expect(discover.status).toBe(200);
    const handles = (discover.body.profiles as Array<{ handle: string }>).map((p) => p.handle);
    expect(handles).toContain('ananya_rao');
    expect(handles).toContain('kabir_verma');

    // Blind liking without a real photo or prompt targetId must fail
    const blindLike = await request(app)
      .post('/api/interactions')
      .set('Authorization', `Bearer ${nehaToken}`)
      .send({
        toUserId: 'usr-ananya',
        targetItemId: 'non-existent-node',
        kind: 'like',
        comment: 'Hi',
      });
    expect(blindLike.status).toBe(400);

    // Targeted response-first Like on Ananya's prompt succeeds
    const validLike = await request(app)
      .post('/api/interactions')
      .set('Authorization', `Bearer ${nehaToken}`)
      .send({
        toUserId: 'usr-ananya',
        targetItemId: 'pr-ananya-1',
        kind: 'like',
        comment: 'Two kilos of clay before 9 a.m. is already impressive.',
      });
    expect(validLike.status).toBe(201);
    expect(validLike.body.status).toBe('sent');
    expect(validLike.body.interaction.targetQuestion).toBe(
      'Something that takes me two tries every week',
    );
  });

  it('enforces weekly Rose limits on Standouts and converts incoming Rose into contextual match chat', async () => {
    const standouts = await request(app)
      .get('/api/profiles/standouts')
      .set('Authorization', `Bearer ${nehaToken}`);
    expect(standouts.status).toBe(200);
    expect(standouts.body.rosesRemaining).toBe(2);

    // Send 1st Rose to Kabir
    const rose1 = await request(app)
      .post('/api/interactions')
      .set('Authorization', `Bearer ${nehaToken}`)
      .send({
        toUserId: 'usr-kabir',
        targetItemId: 'pr-kabir-1',
        kind: 'rose',
        comment: 'Please introduce Biscuit on our first walk.',
      });
    expect(rose1.status).toBe(201);
    expect(rose1.body.rosesRemaining).toBe(1);

    // Check Likes inbox: Samir's pre-seeded Rose should be pinned
    const likes = await request(app)
      .get('/api/interactions/likes')
      .set('Authorization', `Bearer ${nehaToken}`);
    expect(likes.status).toBe(200);
    expect(likes.body.likes.length).toBeGreaterThanOrEqual(1);
    const samirRose = likes.body.likes[0];
    expect(samirRose.interaction.kind).toBe('rose');
    expect(samirRose.fromProfile.handle).toBe('samir_patel');

    // Match on Samir's Rose with a reply
    const matchRes = await request(app)
      .post(`/api/interactions/likes/${samirRose.interaction.id}/respond`)
      .set('Authorization', `Bearer ${nehaToken}`)
      .send({
        action: 'match',
        replyText: 'Corner table near 12th Main, Saturday 7:45 a.m.?',
      });
    expect(matchRes.status).toBe(201);
    expect(matchRes.body.status).toBe('matched');

    const matchId = matchRes.body.match.id as string;
    const threadRes = await request(app)
      .get(`/api/interactions/matches/${matchId}/messages`)
      .set('Authorization', `Bearer ${nehaToken}`);
    expect(threadRes.status).toBe(200);
    expect(threadRes.body.messages.length).toBe(2);
    expect(threadRes.body.match.originQuestion).toBe('My simple Sunday ritual');

    // Submit We Met feedback
    const weMetRes = await request(app)
      .post(`/api/interactions/matches/${matchId}/we-met`)
      .set('Authorization', `Bearer ${nehaToken}`)
      .send({
        metInPerson: true,
        wouldSeeAgain: true,
        feedbackNote: 'Great conversation and showed up on time.',
      });
    expect(weMetRes.status).toBe(201);
    expect(weMetRes.body.match.weMetSubmittedBy).toContain('usr-neha');
  });

  it('audits prompt answers via /api/ai/prompt-coach', async () => {
    const res = await request(app)
      .post('/api/ai/prompt-coach')
      .set('Authorization', `Bearer ${nehaToken}`)
      .send({
        question: 'An opinion I stand by at dinner',
        answer: 'Looking for a seamless journey with good vibes only.',
      });
    expect(res.status).toBe(200);
    expect(res.body.flaggedWords).toContain('seamless');
    expect(res.body.flaggedWords).toContain('journey');
    expect(res.body.flaggedCliches).toContain('good vibes only');
  });
});

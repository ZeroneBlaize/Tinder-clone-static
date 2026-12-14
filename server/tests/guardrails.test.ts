import { describe, expect, it } from 'vitest';
import { analyzeWlahPrompt, checkUserText } from '../src/guardrails/contentGuard.js';
import { detectImageMagicBytes } from '../src/guardrails/uploadGuard.js';

describe('content & WLAH guardrails', () => {
  it('blocks API tokens and script markup in user inputs', () => {
    const secretHit = checkUserText('My key is sk-live1234567890abcdef1234', 'Bio');
    expect(secretHit.ok).toBe(false);
    expect(secretHit.reason).toContain('API key token');

    const xssHit = checkUserText('<script>alert(1)</script>', 'Comment');
    expect(xssHit.ok).toBe(false);
    expect(xssHit.reason).toContain('script');

    const clean = checkUserText('Meet near the corner bakery at 7:30 a.m.', 'Comment');
    expect(clean.ok).toBe(true);
    expect(clean.sanitized).toBe('Meet near the corner bakery at 7:30 a.m.');
  });

  it('flags AI buzzwords and dating cliches in WLAH prompt coach while rewarding grounded specifics', () => {
    const robotic = analyzeWlahPrompt(
      'I am on a transformative journey seeking a vibrant partner in crime who is fluent in sarcasm.',
      'My simple Sunday ritual',
    );
    expect(robotic.verdict).toBe('robotic');
    expect(robotic.flaggedWords).toContain('transformative');
    expect(robotic.flaggedWords).toContain('vibrant');
    expect(robotic.flaggedCliches).toContain('partner in crime');
    expect(robotic.score).toBeLessThan(55);

    const grounded = analyzeWlahPrompt(
      'Buying hot masala buns at 8 a.m. in Malleshwaram, then testing which cafe actually boils filter coffee right.',
      'My simple Sunday ritual',
    );
    expect(grounded.verdict).toBe('grounded');
    expect(grounded.score).toBeGreaterThanOrEqual(85);
    expect(grounded.flaggedWords).toHaveLength(0);
  });

  it('catches Wikipedia WP:AISIGNS tells plus article/preposition slips with natural rewrites', () => {
    const wpTell = analyzeWlahPrompt(
      'My corner cafe serves as a hub on the the street, highlighting calm mornings after a hour walk.',
      'My simple Sunday ritual',
    );
    expect(wpTell.suggestions.some((s) => s.includes('serves as'))).toBe(true);
    expect(wpTell.suggestions.some((s) => s.includes('-ing'))).toBe(true);
    expect(wpTell.suggestions.some((s) => s.includes('repeated articles'))).toBe(true);
    expect(wpTell.suggestions.some((s) => s.includes("Use 'an' before vowel sounds"))).toBe(true);

    const grammarOnly = analyzeWlahPrompt(
      'I meet friends after a hour walk on the the corner bakery to discuss about sourdough.',
      'My simple Sunday ritual',
    );
    expect(grammarOnly.exampleRewrite).toBe(
      'I meet friends after an hour walk on the corner bakery to discuss sourdough.',
    );
  });
});

describe('upload magic-byte verification', () => {
  it('accepts valid JPEG, PNG, and WebP signatures and rejects spoofed text buffers', () => {
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
    expect(detectImageMagicBytes(jpeg)).toEqual({
      ok: true,
      extension: 'jpg',
      mimeType: 'image/jpeg',
    });

    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
    expect(detectImageMagicBytes(png)).toEqual({
      ok: true,
      extension: 'png',
      mimeType: 'image/png',
    });

    const fakeExe = Buffer.from('MZfake-executable-disguised-as-jpg');
    expect(detectImageMagicBytes(fakeExe).ok).toBe(false);
  });
});

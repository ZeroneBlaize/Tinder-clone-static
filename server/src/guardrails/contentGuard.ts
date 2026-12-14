const SECRET_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  { pattern: /\b(sk-[A-Za-z0-9]{16,})\b/, reason: 'API key token pattern detected' },
  { pattern: /\b(ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/, reason: 'GitHub token pattern detected' },
  { pattern: /\b(AKIA[0-9A-Z]{16})\b/, reason: 'Cloud access key pattern detected' },
  { pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----/, reason: 'Private key material detected' },
];

const UNSAFE_MARKUP_PATTERNS: RegExp[] = [
  /<\s*script\b/i,
  /javascript\s*:/i,
  /\bon(?:error|load|click|mouseover|focus)\s*=/i,
  /<\s*iframe\b/i,
];

const WLAH_BANNED_WORDS: string[] = [
  'pivotal',
  'transformative',
  'innovative',
  'dynamic',
  'robust',
  'seamless',
  'unparalleled',
  'comprehensive',
  'nuanced',
  'vibrant',
  'delve',
  'tapestry',
  'testament',
  'landscape',
  'realm',
  'journey',
  'showcase',
  'furthermore',
  'moreover',
  'additionally',
  'synergy',
  'passionate',
  'intricate',
  'underscore',
  'foster',
  'multifaceted',
  'paradigm',
  'embark',
  'elevate',
  'harness',
];

const WP_COPULA_RE = /\b(?:serves|stands|acts|functions)\s+as\s+(a|an|the)\b/gi;
const WP_NEGATIVE_PARALLEL_RE = /\bnot\s+only\b.{1,60}\bbut\s+also\b|\bit(?:'s|\s+is)\s+not\s+(?:just|merely)\b/i;
const WP_TRAILING_ING_RE = /,\s*(?:highlighting|showcasing|underscoring|reflecting|ensuring|fostering)\s+[a-z]/i;
const REPEATED_ARTICLE_PREP_RE = /\b(the|a|an|to|in|on|for|of|with)\s+\1\b/gi;
const GRAMMAR_PREPOSITION_RULES: Array<{ pattern: RegExp; repl: string; hint: string }> = [
  { pattern: /\bdiscuss\s+about\b/gi, repl: 'discuss', hint: "Use 'discuss' instead of 'discuss about'." },
  { pattern: /\bemphasi[sz]e\s+on\b/gi, repl: 'emphasize', hint: "Use 'emphasize' instead of 'emphasize on'." },
  { pattern: /\bcope\s+up\s+with\b/gi, repl: 'cope with', hint: "Use 'cope with' instead of 'cope up with'." },
  { pattern: /\bin\s+a\s+daily\s+basis\b/gi, repl: 'on a daily basis', hint: "Use 'on a daily basis'." },
  { pattern: /\bdepends\s+of\b/gi, repl: 'depends on', hint: "Use 'depends on' instead of 'depends of'." },
  { pattern: /\ba\s+(hour|hours|honest|honor|honour|heir|mba|sql|api|llm)\b/gi, repl: 'an $1', hint: "Use 'an' before vowel sounds (like 'an hour' or 'an MBA')." },
  { pattern: /\ban\s+(university|unique|user|users|useful|unit|one-time)\b/gi, repl: 'a $1', hint: "Use 'a' before consonant sounds (like 'a user' or 'a university')." },
];

const DATING_CLICHES: string[] = [
  'fluent in sarcasm',
  'partner in crime',
  'love to laugh',
  'work hard play hard',
  'looking for the pam to my jim',
  'pineapple on pizza',
  'just ask',
  'good vibes only',
];

export interface TextGuardResult {
  ok: boolean;
  sanitized: string;
  reason?: string;
}

export interface WlahPromptAudit {
  score: number;
  verdict: 'grounded' | 'needs-detail' | 'robotic';
  flaggedWords: string[];
  flaggedCliches: string[];
  suggestions: string[];
  exampleRewrite: string;
}

/**
 * Strip ASCII control chars and dangerous angle brackets while keeping normal punctuation.
 */
export function sanitizeText(raw: string, maxLength = 500): string {
  const cleaned = raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.slice(0, maxLength);
}

/**
 * Validate user text against secret leakage and script injection patterns.
 */
export function checkUserText(raw: string, fieldName: string, maxLength = 500): TextGuardResult {
  for (const { pattern, reason } of SECRET_PATTERNS) {
    if (pattern.test(raw)) {
      return { ok: false, sanitized: '', reason: `${fieldName}: ${reason}` };
    }
  }
  for (const pattern of UNSAFE_MARKUP_PATTERNS) {
    if (pattern.test(raw)) {
      return { ok: false, sanitized: '', reason: `${fieldName}: disallowed script markup` };
    }
  }
  const sanitized = sanitizeText(raw, maxLength);
  return { ok: true, sanitized };
}

/**
 * Score and coach a Hinge-style prompt answer using WLAH principles.
 */
export function analyzeWlahPrompt(answer: string, question?: string): WlahPromptAudit {
  const normalized = sanitizeText(answer, 320);
  const lower = normalized.toLowerCase();

  const flaggedWords = WLAH_BANNED_WORDS.filter((word) =>
    new RegExp(`\\b${word}\\b`, 'i').test(lower),
  );
  const flaggedCliches = DATING_CLICHES.filter((phrase) => lower.includes(phrase));
  const hasEmDash = normalized.includes('\u2014');
  const hasCopulaAvoidance = new RegExp(WP_COPULA_RE.source, 'i').test(normalized);
  const hasNegParallel = WP_NEGATIVE_PARALLEL_RE.test(normalized);
  const hasTrailingIng = WP_TRAILING_ING_RE.test(normalized);
  const hasRepeatedArtPrep = new RegExp(REPEATED_ARTICLE_PREP_RE.source, 'i').test(normalized);

  const grammarHints: string[] = [];
  let cleanedCopy = normalized.replace(REPEATED_ARTICLE_PREP_RE, '$1');
  if (hasRepeatedArtPrep) {
    grammarHints.push('Trim repeated articles or prepositions (like "the the" or "to to").');
  }
  for (const rule of GRAMMAR_PREPOSITION_RULES) {
    if (new RegExp(rule.pattern.source, 'i').test(cleanedCopy)) {
      grammarHints.push(rule.hint);
      cleanedCopy = cleanedCopy.replace(rule.pattern, rule.repl);
    }
  }
  cleanedCopy = cleanedCopy.replace(WP_COPULA_RE, 'is $1');

  const wordCount = normalized ? normalized.split(/\s+/).length : 0;
  const hasSpecificSignal =
    /\d/.test(normalized) ||
    /\b(sunday|saturday|friday|tuesday|morning|rain|market|vinyl|coffee|train|trail|bakery|library|dog|spice)\b/i.test(
      normalized,
    );

  let score = 88;
  score -= flaggedWords.length * 18;
  score -= flaggedCliches.length * 22;
  if (hasEmDash) score -= 8;
  if (hasCopulaAvoidance) score -= 10;
  if (hasNegParallel) score -= 10;
  if (hasTrailingIng) score -= 10;
  score -= grammarHints.length * 7;
  if (wordCount < 6) score -= 18;
  if (wordCount > 45) score -= 8;
  if (hasSpecificSignal) score += 8;

  const clampedScore = Math.max(12, Math.min(98, score));

  const suggestions: string[] = [];
  if (flaggedWords.length > 0) {
    suggestions.push(
      `Drop buzzwords (${flaggedWords.join(', ')}) and say what actually happened or what you do on a Tuesday.`,
    );
  }
  if (flaggedCliches.length > 0) {
    suggestions.push(
      `Replace tired dating phrases (${flaggedCliches.join(', ')}) with one concrete opinion or habit.`,
    );
  }
  if (hasCopulaAvoidance) {
    suggestions.push('Replace "serves as" / "stands as" with plain "is" so it sounds conversational.');
  }
  if (hasNegParallel) {
    suggestions.push('Skip "not just X, it is Y" antithesis phrasing and state what you actually mean directly.');
  }
  if (hasTrailingIng) {
    suggestions.push('Cut trailing "-ing" summary phrases (like ", highlighting...") and keep the real detail.');
  }
  for (const hint of grammarHints) {
    suggestions.push(hint);
  }
  if (hasEmDash) {
    suggestions.push('Split em-dash pauses into two crisp sentences with a period or comma.');
  }
  if (wordCount < 6) {
    suggestions.push('Add one small scene, place, or number so someone has an easy hook to reply to.');
  }
  if (!hasSpecificSignal) {
    suggestions.push('Name a real food spot, album, time of day, or neighborhood routine.');
  }
  if (suggestions.length === 0) {
    suggestions.push('Reads clearly and gives someone an obvious opening question.');
  }

  let verdict: WlahPromptAudit['verdict'] = 'grounded';
  if (clampedScore < 55) {
    verdict = 'robotic';
  } else if (clampedScore < 78) {
    verdict = 'needs-detail';
  }

  const promptHint = (question ?? '').toLowerCase();
  let exampleRewrite =
    grammarHints.length > 0 && flaggedWords.length === 0 && flaggedCliches.length === 0
      ? cleanedCopy
      : 'Buying sourdough at 8 a.m. before the rain starts, then eating the heel standing by the kitchen counter.';
  if (grammarHints.length === 0 || flaggedWords.length > 0 || flaggedCliches.length > 0) {
    if (promptHint.includes('opinion') || promptHint.includes('hill')) {
      exampleRewrite =
        'Voice notes over two minutes need chapter markers. Anything shorter gets a pass.';
    } else if (promptHint.includes('together') || promptHint.includes('date')) {
      exampleRewrite =
        'Splitting two plates of momos near the old market, then walking home slow without checking our phones.';
    }
  }

  return {
    score: clampedScore,
    verdict,
    flaggedWords,
    flaggedCliches,
    suggestions,
    exampleRewrite,
  };
}

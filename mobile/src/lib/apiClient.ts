import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import type {
  DateCheckInRecord,
  IncomingLikeItem,
  MatchRecord,
  MatchSummary,
  MessageRecord,
  Profile,
  WlahPromptAudit,
} from '../types';

const TOKEN_KEY = 'kindred_mobile_auth_token';
const API_OVERRIDE_KEY = 'kindred_mobile_api_url';

function trimTrailingSlash(url: string): string {
  return url.replace(/\/+$/, '');
}

function defaultApiBaseUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (envUrl) return trimTrailingSlash(envUrl);
  if (Platform.OS === 'android') return 'http://10.0.2.2:4000';
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const port = window.location.port;
    if (port && port !== '8081' && port !== '19006') {
      return trimTrailingSlash(window.location.origin);
    }
  }
  return 'http://localhost:4000';
}

let cachedBaseUrl: string | null = null;

export function getApiBaseUrl(): string {
  return cachedBaseUrl ?? defaultApiBaseUrl();
}

export async function initApiBaseUrl(): Promise<string> {
  const saved = await AsyncStorage.getItem(API_OVERRIDE_KEY);
  cachedBaseUrl = saved ? trimTrailingSlash(saved) : defaultApiBaseUrl();
  return cachedBaseUrl;
}

export async function setApiBaseUrlOverride(url: string | null): Promise<string> {
  const cleaned = url ? trimTrailingSlash(url.trim()) : '';
  if (cleaned) {
    await AsyncStorage.setItem(API_OVERRIDE_KEY, cleaned);
    cachedBaseUrl = cleaned;
  } else {
    await AsyncStorage.removeItem(API_OVERRIDE_KEY);
    cachedBaseUrl = defaultApiBaseUrl();
  }
  return cachedBaseUrl;
}

export function resolveMediaUrl(raw?: string | null): string {
  if (!raw) return '';
  if (raw.startsWith('/')) {
    return `${getApiBaseUrl()}${raw}`;
  }
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function formatShortTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export async function getStoredToken(): Promise<string | null> {
  return AsyncStorage.getItem(TOKEN_KEY);
}

export async function setStoredToken(token: string | null): Promise<void> {
  if (token) {
    await AsyncStorage.setItem(TOKEN_KEY, token);
  } else {
    await AsyncStorage.removeItem(TOKEN_KEY);
  }
}

async function requestJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (!cachedBaseUrl) {
    await initApiBaseUrl();
  }
  const token = await getStoredToken();
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${getApiBaseUrl()}${path}`, { ...init, headers });
  const data = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data;
}

export const mobileApi = {
  login(identifier: string, password: string) {
    return requestJson<{ token: string; user: Profile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    });
  },
  register(payload: {
    handle: string;
    email: string;
    password: string;
    displayName: string;
    age: number;
    city: string;
    neighborhood?: string;
    jobTitle?: string;
    intent?: Profile['intent'];
  }) {
    return requestJson<{ token: string; user: Profile }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  getMe() {
    return requestJson<{ user: Profile }>('/api/auth/me');
  },
  getDiscover(ignoreDealbreakers = false) {
    const query = ignoreDealbreakers ? '?ignoreDealbreakers=true' : '';
    return requestJson<{ profiles: Profile[]; dealbreakers: Profile['dealbreakers'] }>(
      `/api/profiles/discover${query}`,
    );
  },
  getStandouts() {
    return requestJson<{
      standouts: Profile[];
      rosesRemaining: number;
      roseResetAt: string;
    }>('/api/profiles/standouts');
  },
  getPromptBank() {
    return requestJson<{ prompts: string[] }>('/api/profiles/prompts-bank');
  },
  updateMe(patch: Partial<Profile>) {
    return requestJson<{ user: Profile }>('/api/profiles/me', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },
  sendInteraction(payload: {
    toUserId: string;
    targetItemId?: string;
    kind: 'like' | 'rose' | 'pass';
    comment?: string;
  }) {
    return requestJson<{
      status: 'sent' | 'matched' | 'passed';
      match?: MatchRecord;
      partner?: Profile;
      rosesRemaining: number;
    }>('/api/interactions', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  getIncomingLikes() {
    return requestJson<{ likes: IncomingLikeItem[] }>('/api/interactions/likes');
  },
  respondToLike(interactionId: string, action: 'match' | 'dismiss', replyText?: string) {
    return requestJson<{
      status: 'matched' | 'dismissed';
      match?: MatchRecord;
      partner?: Profile;
    }>(`/api/interactions/likes/${interactionId}/respond`, {
      method: 'POST',
      body: JSON.stringify({ action, replyText }),
    });
  },
  getMatches() {
    return requestJson<{ matches: MatchSummary[] }>('/api/interactions/matches');
  },
  getMessages(matchId: string) {
    return requestJson<{
      match: MatchRecord;
      partner: Profile;
      messages: MessageRecord[];
      checkIns: DateCheckInRecord[];
      nudges: Array<{ id: string; message: string }>;
    }>(`/api/interactions/matches/${matchId}/messages`);
  },
  sendMessage(matchId: string, text: string) {
    return requestJson<{ message: MessageRecord }>(
      `/api/interactions/matches/${matchId}/messages`,
      {
        method: 'POST',
        body: JSON.stringify({ text }),
      },
    );
  },
  submitWeMet(
    matchId: string,
    payload: { metInPerson: boolean; wouldSeeAgain: boolean; feedbackNote?: string },
  ) {
    return requestJson<{ checkIn: DateCheckInRecord; match: MatchRecord }>(
      `/api/interactions/matches/${matchId}/we-met`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
  },
  reportMember(payload: { targetUserId: string; reason: string; details?: string }) {
    return requestJson<{ ok: boolean; reportId: string }>('/api/interactions/report', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  coachPrompt(question: string, answer: string) {
    return requestJson<WlahPromptAudit>('/api/ai/prompt-coach', {
      method: 'POST',
      body: JSON.stringify({ question, answer }),
    });
  },
};

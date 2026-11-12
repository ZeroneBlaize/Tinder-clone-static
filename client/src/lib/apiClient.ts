import type {
  DateCheckInRecord,
  IncomingLikeItem,
  MatchRecord,
  MatchSummary,
  MessageRecord,
  PhotoItem,
  Profile,
  WlahPromptAudit,
} from '../types';

const TOKEN_KEY = 'kindred_auth_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function requestJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(init.headers);
  if (!(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(path, { ...init, headers });
  const data = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data;
}

export const apiClient = {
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
  getPromptsBank() {
    return requestJson<{ prompts: string[] }>('/api/profiles/prompts-bank');
  },
  updateProfile(patch: Partial<Profile>) {
    return requestJson<{ user: Profile }>('/api/profiles/me', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },
  uploadPhoto(file: File, caption: string) {
    const form = new FormData();
    form.append('photo', file);
    form.append('caption', caption);
    return requestJson<{ photo: PhotoItem; user: Profile }>('/api/profiles/me/photos', {
      method: 'POST',
      body: form,
    });
  },
  deletePhoto(photoId: string) {
    return requestJson<{ user: Profile }>(`/api/profiles/me/photos/${photoId}`, {
      method: 'DELETE',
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
  getLikes() {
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
  getMatchThread(matchId: string) {
    return requestJson<{
      match: MatchRecord;
      partner: Profile;
      messages: MessageRecord[];
      checkIns: DateCheckInRecord[];
      nudges: string[];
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

export type DatingIntent =
  | 'Long-term relationship'
  | 'Intentional dating'
  | 'Figuring out dating goals';

export interface PhotoItem {
  id: string;
  url: string;
  caption: string;
}

export interface PromptItem {
  id: string;
  question: string;
  answer: string;
}

export interface Dealbreakers {
  minAge: number;
  maxAge: number;
  sameCityOnly: boolean;
  preferredIntent: DatingIntent | 'Any';
}

export interface Profile {
  id: string;
  handle: string;
  displayName: string;
  age: number;
  city: string;
  neighborhood: string;
  jobTitle: string;
  education: string;
  height: string;
  intent: DatingIntent;
  dealbreakers: Dealbreakers;
  rosesRemaining: number;
  roseResetAt: string;
  standoutEligible: boolean;
  photos: PhotoItem[];
  prompts: PromptItem[];
  createdAt: string;
}

export interface InteractionRecord {
  id: string;
  fromUserId: string;
  toUserId: string;
  targetItemId: string;
  targetItemType: 'photo' | 'prompt';
  targetQuestion: string;
  targetSnippet: string;
  kind: 'like' | 'rose' | 'pass';
  comment: string;
  status: 'pending' | 'matched' | 'dismissed';
  createdAt: string;
}

export interface IncomingLikeItem {
  interaction: InteractionRecord;
  fromProfile: Profile;
}

export interface MatchRecord {
  id: string;
  participantIds: [string, string];
  originTargetItemId: string;
  originTargetType: 'photo' | 'prompt';
  originQuestion: string;
  originSnippet: string;
  originComment: string;
  originKind: 'like' | 'rose';
  createdAt: string;
  lastMessageAt: string;
  weMetSubmittedBy: string[];
}

export interface MessageRecord {
  id: string;
  matchId: string;
  senderId: string;
  text: string;
  createdAt: string;
}

export interface MatchSummary {
  match: MatchRecord;
  partner: Profile;
  lastMessage: MessageRecord | null;
  messagesCount: number;
  yourTurn: boolean;
}

export interface DateCheckInRecord {
  id: string;
  matchId: string;
  userId: string;
  metInPerson: boolean;
  wouldSeeAgain: boolean;
  feedbackNote: string;
  createdAt: string;
}

export interface WlahPromptAudit {
  score: number;
  verdict: 'grounded' | 'needs-detail' | 'robotic';
  flaggedWords: string[];
  flaggedCliches: string[];
  suggestions: string[];
  exampleRewrite: string;
}

export type AppTab = 'discover' | 'standouts' | 'likes' | 'matches' | 'profile';

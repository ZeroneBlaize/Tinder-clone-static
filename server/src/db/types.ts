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

export interface UserRecord {
  id: string;
  handle: string;
  email: string;
  passwordHash: string;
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

export type PublicProfile = Omit<UserRecord, 'email' | 'passwordHash'>;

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

export interface DateCheckInRecord {
  id: string;
  matchId: string;
  userId: string;
  metInPerson: boolean;
  wouldSeeAgain: boolean;
  feedbackNote: string;
  createdAt: string;
}

export interface ReportRecord {
  id: string;
  reporterId: string;
  targetUserId: string;
  reason: string;
  details: string;
  createdAt: string;
}

export interface StoreRepository {
  init(): Promise<void>;
  close(): Promise<void>;
  countUsers(): Promise<number>;
  getUserById(id: string): Promise<UserRecord | null>;
  getUserByEmail(email: string): Promise<UserRecord | null>;
  getUserByHandle(handle: string): Promise<UserRecord | null>;
  listAllUsers(): Promise<UserRecord[]>;
  createUser(user: UserRecord): Promise<UserRecord>;
  updateUser(id: string, patch: Partial<UserRecord>): Promise<UserRecord | null>;
  createInteraction(interaction: InteractionRecord): Promise<InteractionRecord>;
  getInteractionById(id: string): Promise<InteractionRecord | null>;
  updateInteraction(
    id: string,
    patch: Partial<InteractionRecord>,
  ): Promise<InteractionRecord | null>;
  listInteractionsFrom(userId: string): Promise<InteractionRecord[]>;
  listIncomingInteractions(toUserId: string): Promise<InteractionRecord[]>;
  findPendingMutualInteraction(
    fromUserId: string,
    toUserId: string,
  ): Promise<InteractionRecord | null>;
  createMatch(match: MatchRecord): Promise<MatchRecord>;
  getMatchById(id: string): Promise<MatchRecord | null>;
  listMatchesForUser(userId: string): Promise<MatchRecord[]>;
  updateMatch(id: string, patch: Partial<MatchRecord>): Promise<MatchRecord | null>;
  createMessage(message: MessageRecord): Promise<MessageRecord>;
  listMessagesForMatch(matchId: string): Promise<MessageRecord[]>;
  createDateCheckIn(checkIn: DateCheckInRecord): Promise<DateCheckInRecord>;
  listDateCheckInsForMatch(matchId: string): Promise<DateCheckInRecord[]>;
  createReport(report: ReportRecord): Promise<ReportRecord>;
}

export function toPublicProfile(user: UserRecord): PublicProfile {
  const { email: _email, passwordHash: _passwordHash, ...pub } = user;
  return pub;
}

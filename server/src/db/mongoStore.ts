import mongoose, { Schema } from 'mongoose';
import type {
  DateCheckInRecord,
  InteractionRecord,
  MatchRecord,
  MessageRecord,
  ReportRecord,
  StoreRepository,
  UserRecord,
} from './types.js';

const photoSchema = new Schema(
  {
    id: { type: String, required: true },
    url: { type: String, required: true },
    caption: { type: String, default: '' },
  },
  { _id: false },
);

const promptSchema = new Schema(
  {
    id: { type: String, required: true },
    question: { type: String, required: true },
    answer: { type: String, required: true },
  },
  { _id: false },
);

const userSchema = new Schema<UserRecord>(
  {
    id: { type: String, required: true, unique: true },
    handle: { type: String, required: true, unique: true, lowercase: true },
    email: { type: String, required: true, unique: true, lowercase: true },
    passwordHash: { type: String, required: true },
    displayName: { type: String, required: true },
    age: { type: Number, required: true },
    city: { type: String, required: true },
    neighborhood: { type: String, required: true },
    jobTitle: { type: String, required: true },
    education: { type: String, required: true },
    height: { type: String, required: true },
    intent: { type: String, required: true },
    dealbreakers: { type: Schema.Types.Mixed, required: true },
    rosesRemaining: { type: Number, required: true },
    roseResetAt: { type: String, required: true },
    standoutEligible: { type: Boolean, required: true },
    photos: { type: [photoSchema], default: [] },
    prompts: { type: [promptSchema], default: [] },
    createdAt: { type: String, required: true },
  },
  { versionKey: false },
);

const interactionSchema = new Schema<InteractionRecord>(
  {
    id: { type: String, required: true, unique: true },
    fromUserId: { type: String, required: true, index: true },
    toUserId: { type: String, required: true, index: true },
    targetItemId: { type: String, required: true },
    targetItemType: { type: String, required: true },
    targetQuestion: { type: String, required: true },
    targetSnippet: { type: String, required: true },
    kind: { type: String, required: true },
    comment: { type: String, default: '' },
    status: { type: String, required: true, index: true },
    createdAt: { type: String, required: true },
  },
  { versionKey: false },
);

const matchSchema = new Schema<MatchRecord>(
  {
    id: { type: String, required: true, unique: true },
    participantIds: { type: [String], required: true, index: true },
    originTargetItemId: { type: String, required: true },
    originTargetType: { type: String, required: true },
    originQuestion: { type: String, required: true },
    originSnippet: { type: String, required: true },
    originComment: { type: String, default: '' },
    originKind: { type: String, required: true },
    createdAt: { type: String, required: true },
    lastMessageAt: { type: String, required: true },
    weMetSubmittedBy: { type: [String], default: [] },
  },
  { versionKey: false },
);

const messageSchema = new Schema<MessageRecord>(
  {
    id: { type: String, required: true, unique: true },
    matchId: { type: String, required: true, index: true },
    senderId: { type: String, required: true },
    text: { type: String, required: true },
    createdAt: { type: String, required: true },
  },
  { versionKey: false },
);

const dateCheckInSchema = new Schema<DateCheckInRecord>(
  {
    id: { type: String, required: true, unique: true },
    matchId: { type: String, required: true, index: true },
    userId: { type: String, required: true },
    metInPerson: { type: Boolean, required: true },
    wouldSeeAgain: { type: Boolean, required: true },
    feedbackNote: { type: String, default: '' },
    createdAt: { type: String, required: true },
  },
  { versionKey: false },
);

const reportSchema = new Schema<ReportRecord>(
  {
    id: { type: String, required: true, unique: true },
    reporterId: { type: String, required: true },
    targetUserId: { type: String, required: true },
    reason: { type: String, required: true },
    details: { type: String, default: '' },
    createdAt: { type: String, required: true },
  },
  { versionKey: false },
);

const UserModel = mongoose.models.KindredUser ?? mongoose.model('KindredUser', userSchema);
const InteractionModel =
  mongoose.models.KindredInteraction ?? mongoose.model('KindredInteraction', interactionSchema);
const MatchModel = mongoose.models.KindredMatch ?? mongoose.model('KindredMatch', matchSchema);
const MessageModel =
  mongoose.models.KindredMessage ?? mongoose.model('KindredMessage', messageSchema);
const DateCheckInModel =
  mongoose.models.KindredDateCheckIn ?? mongoose.model('KindredDateCheckIn', dateCheckInSchema);
const ReportModel = mongoose.models.KindredReport ?? mongoose.model('KindredReport', reportSchema);

export class MongoStore implements StoreRepository {
  private readonly uri: string;

  constructor(uri: string) {
    this.uri = uri;
  }

  async init(): Promise<void> {
    await mongoose.connect(this.uri);
  }

  async close(): Promise<void> {
    await mongoose.disconnect();
  }

  async countUsers(): Promise<number> {
    return UserModel.countDocuments();
  }

  async getUserById(id: string): Promise<UserRecord | null> {
    return UserModel.findOne({ id }).lean<UserRecord>();
  }

  async getUserByEmail(email: string): Promise<UserRecord | null> {
    return UserModel.findOne({ email: email.toLowerCase() }).lean<UserRecord>();
  }

  async getUserByHandle(handle: string): Promise<UserRecord | null> {
    return UserModel.findOne({ handle: handle.toLowerCase() }).lean<UserRecord>();
  }

  async listAllUsers(): Promise<UserRecord[]> {
    return UserModel.find({}).sort({ createdAt: 1 }).lean<UserRecord[]>();
  }

  async createUser(user: UserRecord): Promise<UserRecord> {
    const normalized: UserRecord = {
      ...user,
      handle: user.handle.toLowerCase(),
      email: user.email.toLowerCase(),
    };
    await UserModel.create(normalized);
    return normalized;
  }

  async updateUser(id: string, patch: Partial<UserRecord>): Promise<UserRecord | null> {
    return UserModel.findOneAndUpdate({ id }, { $set: patch }, { new: true }).lean<UserRecord>();
  }

  async createInteraction(interaction: InteractionRecord): Promise<InteractionRecord> {
    await InteractionModel.create(interaction);
    return interaction;
  }

  async getInteractionById(id: string): Promise<InteractionRecord | null> {
    return InteractionModel.findOne({ id }).lean<InteractionRecord>();
  }

  async updateInteraction(
    id: string,
    patch: Partial<InteractionRecord>,
  ): Promise<InteractionRecord | null> {
    return InteractionModel.findOneAndUpdate(
      { id },
      { $set: patch },
      { new: true },
    ).lean<InteractionRecord>();
  }

  async listInteractionsFrom(userId: string): Promise<InteractionRecord[]> {
    return InteractionModel.find({ fromUserId: userId })
      .sort({ createdAt: -1 })
      .lean<InteractionRecord[]>();
  }

  async listIncomingInteractions(toUserId: string): Promise<InteractionRecord[]> {
    const items = await InteractionModel.find({
      toUserId,
      status: 'pending',
      kind: { $ne: 'pass' },
    })
      .sort({ createdAt: -1 })
      .lean<InteractionRecord[]>();
    return items.sort((a, b) => {
      if (a.kind === 'rose' && b.kind !== 'rose') return -1;
      if (b.kind === 'rose' && a.kind !== 'rose') return 1;
      return b.createdAt.localeCompare(a.createdAt);
    });
  }

  async findPendingMutualInteraction(
    fromUserId: string,
    toUserId: string,
  ): Promise<InteractionRecord | null> {
    return InteractionModel.findOne({
      fromUserId,
      toUserId,
      status: 'pending',
      kind: { $ne: 'pass' },
    }).lean<InteractionRecord>();
  }

  async createMatch(match: MatchRecord): Promise<MatchRecord> {
    await MatchModel.create(match);
    return match;
  }

  async getMatchById(id: string): Promise<MatchRecord | null> {
    return MatchModel.findOne({ id }).lean<MatchRecord>();
  }

  async listMatchesForUser(userId: string): Promise<MatchRecord[]> {
    return MatchModel.find({ participantIds: userId })
      .sort({ lastMessageAt: -1 })
      .lean<MatchRecord[]>();
  }

  async updateMatch(id: string, patch: Partial<MatchRecord>): Promise<MatchRecord | null> {
    return MatchModel.findOneAndUpdate({ id }, { $set: patch }, { new: true }).lean<MatchRecord>();
  }

  async createMessage(message: MessageRecord): Promise<MessageRecord> {
    await MessageModel.create(message);
    return message;
  }

  async listMessagesForMatch(matchId: string): Promise<MessageRecord[]> {
    return MessageModel.find({ matchId }).sort({ createdAt: 1 }).lean<MessageRecord[]>();
  }

  async createDateCheckIn(checkIn: DateCheckInRecord): Promise<DateCheckInRecord> {
    await DateCheckInModel.create(checkIn);
    return checkIn;
  }

  async listDateCheckInsForMatch(matchId: string): Promise<DateCheckInRecord[]> {
    return DateCheckInModel.find({ matchId }).sort({ createdAt: 1 }).lean<DateCheckInRecord[]>();
  }

  async createReport(report: ReportRecord): Promise<ReportRecord> {
    await ReportModel.create(report);
    return report;
  }
}

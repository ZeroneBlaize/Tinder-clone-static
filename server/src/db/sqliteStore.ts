import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type {
  DateCheckInRecord,
  InteractionRecord,
  MatchRecord,
  MessageRecord,
  ReportRecord,
  StoreRepository,
  UserRecord,
} from './types.js';

export class SqliteStore implements StoreRepository {
  private db!: DatabaseSync;
  private readonly dbPath: string;

  constructor(dbPath: string) {
    this.dbPath = dbPath;
  }

  async init(): Promise<void> {
    if (this.dbPath !== ':memory:') {
      fs.mkdirSync(path.dirname(path.resolve(this.dbPath)), { recursive: true });
    }
    this.db = new DatabaseSync(this.dbPath);
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        handle TEXT UNIQUE NOT NULL,
        email TEXT UNIQUE NOT NULL,
        data TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS interactions (
        id TEXT PRIMARY KEY,
        from_user_id TEXT NOT NULL,
        to_user_id TEXT NOT NULL,
        status TEXT NOT NULL,
        created_at TEXT NOT NULL,
        data TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS matches (
        id TEXT PRIMARY KEY,
        user_a TEXT NOT NULL,
        user_b TEXT NOT NULL,
        last_message_at TEXT NOT NULL,
        data TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS messages (
        id TEXT PRIMARY KEY,
        match_id TEXT NOT NULL,
        created_at TEXT NOT NULL,
        data TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS date_check_ins (
        id TEXT PRIMARY KEY,
        match_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        created_at TEXT NOT NULL,
        data TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS reports (
        id TEXT PRIMARY KEY,
        reporter_id TEXT NOT NULL,
        target_user_id TEXT NOT NULL,
        created_at TEXT NOT NULL,
        data TEXT NOT NULL
      );
    `);
  }

  async close(): Promise<void> {
    this.db.close();
  }

  async countUsers(): Promise<number> {
    const row = this.db.prepare('SELECT COUNT(*) as total FROM users').get() as { total: number };
    return Number(row?.total ?? 0);
  }

  async getUserById(id: string): Promise<UserRecord | null> {
    const row = this.db.prepare('SELECT data FROM users WHERE id = ?').get(id) as
      | { data: string }
      | undefined;
    return row ? (JSON.parse(row.data) as UserRecord) : null;
  }

  async getUserByEmail(email: string): Promise<UserRecord | null> {
    const row = this.db
      .prepare('SELECT data FROM users WHERE email = ?')
      .get(email.toLowerCase()) as { data: string } | undefined;
    return row ? (JSON.parse(row.data) as UserRecord) : null;
  }

  async getUserByHandle(handle: string): Promise<UserRecord | null> {
    const row = this.db
      .prepare('SELECT data FROM users WHERE handle = ?')
      .get(handle.toLowerCase()) as { data: string } | undefined;
    return row ? (JSON.parse(row.data) as UserRecord) : null;
  }

  async listAllUsers(): Promise<UserRecord[]> {
    const rows = this.db.prepare('SELECT data FROM users ORDER BY rowid ASC').all() as Array<{
      data: string;
    }>;
    return rows.map((r) => JSON.parse(r.data) as UserRecord);
  }

  async createUser(user: UserRecord): Promise<UserRecord> {
    const normalized: UserRecord = {
      ...user,
      handle: user.handle.toLowerCase(),
      email: user.email.toLowerCase(),
    };
    this.db
      .prepare('INSERT INTO users (id, handle, email, data) VALUES (?, ?, ?, ?)')
      .run(normalized.id, normalized.handle, normalized.email, JSON.stringify(normalized));
    return normalized;
  }

  async updateUser(id: string, patch: Partial<UserRecord>): Promise<UserRecord | null> {
    const existing = await this.getUserById(id);
    if (!existing) return null;
    const updated: UserRecord = {
      ...existing,
      ...patch,
      handle: (patch.handle ?? existing.handle).toLowerCase(),
      email: (patch.email ?? existing.email).toLowerCase(),
    };
    this.db
      .prepare('UPDATE users SET handle = ?, email = ?, data = ? WHERE id = ?')
      .run(updated.handle, updated.email, JSON.stringify(updated), id);
    return updated;
  }

  async createInteraction(interaction: InteractionRecord): Promise<InteractionRecord> {
    this.db
      .prepare(
        'INSERT INTO interactions (id, from_user_id, to_user_id, status, created_at, data) VALUES (?, ?, ?, ?, ?, ?)',
      )
      .run(
        interaction.id,
        interaction.fromUserId,
        interaction.toUserId,
        interaction.status,
        interaction.createdAt,
        JSON.stringify(interaction),
      );
    return interaction;
  }

  async getInteractionById(id: string): Promise<InteractionRecord | null> {
    const row = this.db.prepare('SELECT data FROM interactions WHERE id = ?').get(id) as
      | { data: string }
      | undefined;
    return row ? (JSON.parse(row.data) as InteractionRecord) : null;
  }

  async updateInteraction(
    id: string,
    patch: Partial<InteractionRecord>,
  ): Promise<InteractionRecord | null> {
    const existing = await this.getInteractionById(id);
    if (!existing) return null;
    const updated: InteractionRecord = { ...existing, ...patch };
    this.db
      .prepare('UPDATE interactions SET status = ?, data = ? WHERE id = ?')
      .run(updated.status, JSON.stringify(updated), id);
    return updated;
  }

  async listInteractionsFrom(userId: string): Promise<InteractionRecord[]> {
    const rows = this.db
      .prepare('SELECT data FROM interactions WHERE from_user_id = ? ORDER BY created_at DESC')
      .all(userId) as Array<{ data: string }>;
    return rows.map((r) => JSON.parse(r.data) as InteractionRecord);
  }

  async listIncomingInteractions(toUserId: string): Promise<InteractionRecord[]> {
    const rows = this.db
      .prepare(
        "SELECT data FROM interactions WHERE to_user_id = ? AND status = 'pending' ORDER BY created_at DESC",
      )
      .all(toUserId) as Array<{ data: string }>;
    const items = rows.map((r) => JSON.parse(r.data) as InteractionRecord);
    // Roses pin to the top, followed by newest Likes.
    return items
      .filter((item) => item.kind !== 'pass')
      .sort((a, b) => {
        if (a.kind === 'rose' && b.kind !== 'rose') return -1;
        if (b.kind === 'rose' && a.kind !== 'rose') return 1;
        return b.createdAt.localeCompare(a.createdAt);
      });
  }

  async findPendingMutualInteraction(
    fromUserId: string,
    toUserId: string,
  ): Promise<InteractionRecord | null> {
    const rows = this.db
      .prepare(
        "SELECT data FROM interactions WHERE from_user_id = ? AND to_user_id = ? AND status = 'pending' ORDER BY created_at DESC",
      )
      .all(fromUserId, toUserId) as Array<{ data: string }>;
    for (const r of rows) {
      const parsed = JSON.parse(r.data) as InteractionRecord;
      if (parsed.kind !== 'pass') return parsed;
    }
    return null;
  }

  async createMatch(match: MatchRecord): Promise<MatchRecord> {
    this.db
      .prepare(
        'INSERT INTO matches (id, user_a, user_b, last_message_at, data) VALUES (?, ?, ?, ?, ?)',
      )
      .run(
        match.id,
        match.participantIds[0],
        match.participantIds[1],
        match.lastMessageAt,
        JSON.stringify(match),
      );
    return match;
  }

  async getMatchById(id: string): Promise<MatchRecord | null> {
    const row = this.db.prepare('SELECT data FROM matches WHERE id = ?').get(id) as
      | { data: string }
      | undefined;
    return row ? (JSON.parse(row.data) as MatchRecord) : null;
  }

  async listMatchesForUser(userId: string): Promise<MatchRecord[]> {
    const rows = this.db
      .prepare(
        'SELECT data FROM matches WHERE user_a = ? OR user_b = ? ORDER BY last_message_at DESC',
      )
      .all(userId, userId) as Array<{ data: string }>;
    return rows.map((r) => JSON.parse(r.data) as MatchRecord);
  }

  async updateMatch(id: string, patch: Partial<MatchRecord>): Promise<MatchRecord | null> {
    const existing = await this.getMatchById(id);
    if (!existing) return null;
    const updated: MatchRecord = { ...existing, ...patch };
    this.db
      .prepare('UPDATE matches SET last_message_at = ?, data = ? WHERE id = ?')
      .run(updated.lastMessageAt, JSON.stringify(updated), id);
    return updated;
  }

  async createMessage(message: MessageRecord): Promise<MessageRecord> {
    this.db
      .prepare('INSERT INTO messages (id, match_id, created_at, data) VALUES (?, ?, ?, ?)')
      .run(message.id, message.matchId, message.createdAt, JSON.stringify(message));
    return message;
  }

  async listMessagesForMatch(matchId: string): Promise<MessageRecord[]> {
    const rows = this.db
      .prepare('SELECT data FROM messages WHERE match_id = ? ORDER BY created_at ASC')
      .all(matchId) as Array<{ data: string }>;
    return rows.map((r) => JSON.parse(r.data) as MessageRecord);
  }

  async createDateCheckIn(checkIn: DateCheckInRecord): Promise<DateCheckInRecord> {
    this.db
      .prepare(
        'INSERT INTO date_check_ins (id, match_id, user_id, created_at, data) VALUES (?, ?, ?, ?, ?)',
      )
      .run(
        checkIn.id,
        checkIn.matchId,
        checkIn.userId,
        checkIn.createdAt,
        JSON.stringify(checkIn),
      );
    return checkIn;
  }

  async listDateCheckInsForMatch(matchId: string): Promise<DateCheckInRecord[]> {
    const rows = this.db
      .prepare('SELECT data FROM date_check_ins WHERE match_id = ? ORDER BY created_at ASC')
      .all(matchId) as Array<{ data: string }>;
    return rows.map((r) => JSON.parse(r.data) as DateCheckInRecord);
  }

  async createReport(report: ReportRecord): Promise<ReportRecord> {
    this.db
      .prepare(
        'INSERT INTO reports (id, reporter_id, target_user_id, created_at, data) VALUES (?, ?, ?, ?, ?)',
      )
      .run(
        report.id,
        report.reporterId,
        report.targetUserId,
        report.createdAt,
        JSON.stringify(report),
      );
    return report;
  }
}

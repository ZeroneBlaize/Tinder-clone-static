import { CalendarCheck2, Flag, Flame, Send } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { apiClient } from '../lib/apiClient';
import { formatShortTime, safeMediaUrl } from '../lib/sanitize';
import type { DateCheckInRecord, MatchRecord, MatchSummary, MessageRecord, Profile } from '../types';

interface ChatPageProps {
  initialMatchId?: string | null;
}

export function ChatPage({ initialMatchId }: ChatPageProps) {
  const { user } = useAuth();
  const [matches, setMatches] = useState<MatchSummary[]>([]);
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(initialMatchId ?? null);
  const [activeMatch, setActiveMatch] = useState<MatchRecord | null>(null);
  const [activePartner, setActivePartner] = useState<Profile | null>(null);
  const [messages, setMessages] = useState<MessageRecord[]>([]);
  const [checkIns, setCheckIns] = useState<DateCheckInRecord[]>([]);
  const [nudges, setNudges] = useState<string[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // We Met & Report dialogs
  const [showWeMet, setShowWeMet] = useState(false);
  const [metInPerson, setMetInPerson] = useState(true);
  const [wouldSeeAgain, setWouldSeeAgain] = useState(true);
  const [feedbackNote, setFeedbackNote] = useState('');

  const [showReport, setShowReport] = useState(false);
  const [reportReason, setReportReason] = useState('Harassment or off-platform spam');
  const [reportDetails, setReportDetails] = useState('');

  const loadMatches = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiClient.getMatches();
      setMatches(data.matches);
      setSelectedMatchId((prev) => {
        if (initialMatchId && data.matches.some((m) => m.match.id === initialMatchId)) {
          return initialMatchId;
        }
        if (prev && data.matches.some((m) => m.match.id === prev)) return prev;
        return data.matches[0]?.match.id ?? null;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load matches.');
    } finally {
      setLoading(false);
    }
  }, [initialMatchId]);

  const loadThread = useCallback(async (matchId: string) => {
    setError('');
    try {
      const data = await apiClient.getMatchThread(matchId);
      setActiveMatch(data.match);
      setActivePartner(data.partner);
      setMessages(data.messages);
      setCheckIns(data.checkIns);
      setNudges(data.nudges);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load messages.');
    }
  }, []);

  useEffect(() => {
    void loadMatches();
  }, [loadMatches]);

  useEffect(() => {
    if (selectedMatchId) {
      void loadThread(selectedMatchId);
    }
  }, [selectedMatchId, loadThread]);

  const handleSendMessage = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedMatchId || !draft.trim()) return;
    setSending(true);
    setError('');
    try {
      const res = await apiClient.sendMessage(selectedMatchId, draft);
      setMessages((prev) => [...prev, res.message]);
      setDraft('');
      void loadMatches();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Message failed to send.');
    } finally {
      setSending(false);
    }
  };

  const handleSubmitWeMet = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedMatchId) return;
    try {
      const res = await apiClient.submitWeMet(selectedMatchId, {
        metInPerson,
        wouldSeeAgain,
        feedbackNote,
      });
      setCheckIns((prev) => [...prev, res.checkIn]);
      setActiveMatch(res.match);
      setShowWeMet(false);
      setFeedbackNote('');
      setNotice('Saved your private We Met check-in.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save check-in.');
    }
  };

  const handleReport = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!activePartner) return;
    try {
      await apiClient.reportMember({
        targetUserId: activePartner.id,
        reason: reportReason,
        details: reportDetails,
      });
      setShowReport(false);
      setReportDetails('');
      setNotice('Safety report logged for review.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit report.');
    }
  };

  const hasSubmittedWeMet =
    Boolean(user && activeMatch && activeMatch.weMetSubmittedBy.includes(user.id)) ||
    checkIns.some((c) => c.userId === user?.id);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Matches &amp; chat</h1>
          <p className="page-lead">
            Every thread starts anchored to the exact prompt or photo that sparked it.
          </p>
        </div>
      </div>

      {notice ? <div className="banner-success">{notice}</div> : null}
      {error ? <div className="banner-error">{error}</div> : null}

      {loading ? (
        <div className="empty-state">Loading your conversations...</div>
      ) : matches.length === 0 ? (
        <div className="empty-state">
          <h2 style={{ margin: '0 0 8px', fontFamily: 'var(--font-serif)' }}>
            No matches open yet
          </h2>
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
            Reply to a profile in Discover or match with someone waiting in Likes you.
          </p>
        </div>
      ) : (
        <div className="chat-layout">
          <aside className="match-rail" aria-label="Matched members">
            {matches.map((entry) => {
              const thumb = entry.partner.photos[0]?.url;
              return (
                <button
                  key={entry.match.id}
                  type="button"
                  className={`match-rail-item ${selectedMatchId === entry.match.id ? 'is-selected' : ''}`}
                  onClick={() => setSelectedMatchId(entry.match.id)}
                >
                  {thumb ? (
                    <img
                      className="match-thumb"
                      src={safeMediaUrl(thumb)}
                      alt={entry.partner.displayName}
                    />
                  ) : (
                    <div
                      className="match-thumb"
                      style={{
                        backgroundColor: 'var(--bg-muted)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 700,
                      }}
                    >
                      {entry.partner.displayName.slice(0, 1)}
                    </div>
                  )}

                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '6px',
                      }}
                    >
                      <strong style={{ fontSize: '0.95rem' }}>{entry.partner.displayName}</strong>
                      {entry.yourTurn ? <span className="turn-badge">Your turn</span> : null}
                    </div>
                    <div
                      style={{
                        fontSize: '0.82rem',
                        color: 'var(--text-secondary)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {entry.lastMessage?.text ?? entry.match.originQuestion}
                    </div>
                  </div>
                </button>
              );
            })}
          </aside>

          {activeMatch && activePartner ? (
            <section className="chat-pane" aria-label={`Conversation with ${activePartner.displayName}`}>
              <div className="chat-header">
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <h2 style={{ margin: 0, fontFamily: 'var(--font-serif)', fontSize: '1.35rem' }}>
                      {activePartner.displayName}, {activePartner.age}
                    </h2>
                    {activeMatch.originKind === 'rose' ? (
                      <span className="rose-banner" style={{ marginBottom: 0 }}>
                        <Flame size={13} />
                        Rose match
                      </span>
                    ) : null}
                  </div>
                  <div style={{ fontSize: '0.83rem', color: 'var(--text-muted)' }}>
                    {activePartner.neighborhood}, {activePartner.city} · {activePartner.jobTitle}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={hasSubmittedWeMet}
                    onClick={() => setShowWeMet(true)}
                  >
                    <CalendarCheck2 size={15} />
                    {hasSubmittedWeMet ? 'Date check-in saved' : 'We met'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => setShowReport(true)}
                    title="Safety report"
                  >
                    <Flag size={15} />
                    Report
                  </button>
                </div>
              </div>

              <div className="chat-context-strip">
                <strong style={{ color: 'var(--accent)' }}>Started on {activeMatch.originQuestion}:</strong>{' '}
                {activeMatch.originSnippet}
              </div>

              <div className="chat-messages">
                {messages.length === 0 ? (
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                    Send the first note below. Try picking one quick nudge: {nudges[0]}
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isMine = msg.senderId === user?.id;
                    return (
                      <div key={msg.id} className={`msg-bubble ${isMine ? 'is-mine' : 'is-theirs'}`}>
                        <span>{msg.text}</span>
                        <span className="msg-time">{formatShortTime(msg.createdAt)}</span>
                      </div>
                    );
                  })
                )}
              </div>

              {nudges.length > 0 ? (
                <div style={{ padding: '0 20px 10px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {nudges.map((nudge) => (
                    <button
                      key={nudge}
                      type="button"
                      className="opener-chip"
                      onClick={() => setDraft(nudge)}
                    >
                      {nudge}
                    </button>
                  ))}
                </div>
              ) : null}

              <form onSubmit={handleSendMessage} className="chat-composer">
                <input
                  className="field-input"
                  type="text"
                  placeholder={`Message ${activePartner.displayName}...`}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  maxLength={500}
                />
                <button type="submit" className="btn btn-primary" disabled={sending || !draft.trim()}>
                  <Send size={15} />
                  Send
                </button>
              </form>
            </section>
          ) : null}
        </div>
      )}

      {showWeMet && activePartner ? (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="We met check-in">
          <div className="modal-sheet">
            <h2 style={{ margin: '0 0 8px', fontFamily: 'var(--font-serif)' }}>
              Private date check-in
            </h2>
            <p style={{ margin: '0 0 16px', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
              Your answers stay private from {activePartner.displayName} and help improve your
              Standouts suggestions.
            </p>
            <form onSubmit={handleSubmitWeMet} className="field-grid">
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <input
                  type="checkbox"
                  checked={metInPerson}
                  onChange={(e) => setMetInPerson(e.target.checked)}
                />
                We met in person
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <input
                  type="checkbox"
                  checked={wouldSeeAgain}
                  onChange={(e) => setWouldSeeAgain(e.target.checked)}
                />
                I would grab coffee or see them again
              </label>
              <label className="field-label">
                Quick reflection (optional)
                <textarea
                  className="field-textarea"
                  value={feedbackNote}
                  onChange={(e) => setFeedbackNote(e.target.value)}
                  placeholder="Easy conversation, good listener..."
                />
              </label>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowWeMet(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save check-in
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {showReport && activePartner ? (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Report member">
          <div className="modal-sheet">
            <h2 style={{ margin: '0 0 8px', fontFamily: 'var(--font-serif)' }}>
              Report {activePartner.displayName}
            </h2>
            <form onSubmit={handleReport} className="field-grid">
              <label className="field-label">
                Reason
                <select
                  className="field-select"
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                >
                  <option value="Harassment or off-platform spam">Harassment or off-platform spam</option>
                  <option value="Misleading photos or impersonation">Misleading photos or impersonation</option>
                  <option value="Inappropriate behavior in person">Inappropriate behavior in person</option>
                </select>
              </label>
              <label className="field-label">
                Details
                <textarea
                  className="field-textarea"
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder="Tell us what happened..."
                />
              </label>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowReport(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Submit report
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}

import { Flame, Heart, MapPin, MessageCircle, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { apiClient } from '../lib/apiClient';
import { safeMediaUrl } from '../lib/sanitize';
import type { IncomingLikeItem } from '../types';

interface LikesPageProps {
  onCountsChanged: () => void;
  onMatched: (matchId: string) => void;
}

export function LikesPage({ onCountsChanged, onMatched }: LikesPageProps) {
  const [likes, setLikes] = useState<IncomingLikeItem[]>([]);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const loadLikes = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiClient.getLikes();
      setLikes(data.likes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load incoming likes.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLikes();
  }, [loadLikes]);

  const handleRespond = async (item: IncomingLikeItem, action: 'match' | 'dismiss') => {
    setBusyId(item.interaction.id);
    setError('');
    try {
      const replyText = replyDrafts[item.interaction.id] ?? '';
      const res = await apiClient.respondToLike(item.interaction.id, action, replyText);
      setLikes((prev) => prev.filter((entry) => entry.interaction.id !== item.interaction.id));
      onCountsChanged();
      if (action === 'match' && res.match) {
        onMatched(res.match.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not handle incoming note.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Likes you</h1>
          <p className="page-lead">
            Roses pin to the top. See the exact photo or prompt they reacted to before deciding to
            start a chat.
          </p>
        </div>
      </div>

      {error ? <div className="banner-error">{error}</div> : null}

      {loading ? (
        <div className="empty-state">Checking incoming notes...</div>
      ) : likes.length === 0 ? (
        <div className="empty-state">
          <h2 style={{ margin: '0 0 8px', fontFamily: 'var(--font-serif)' }}>
            No pending likes right now
          </h2>
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
            When someone replies to one of your photos or prompts, their note appears here.
          </p>
        </div>
      ) : (
        <div className="likes-list">
          {likes.map(({ interaction, fromProfile }) => {
            const heroPhoto = fromProfile.photos[0];
            const isRose = interaction.kind === 'rose';
            return (
              <article
                key={interaction.id}
                className={`like-card ${isRose ? 'is-rose' : ''}`}
                aria-label={`Incoming ${interaction.kind} from ${fromProfile.displayName}`}
              >
                {heroPhoto ? (
                  <img
                    className="like-avatar"
                    src={safeMediaUrl(heroPhoto.url)}
                    alt={`${fromProfile.displayName} portrait`}
                  />
                ) : (
                  <div
                    className="like-avatar"
                    style={{
                      backgroundColor: 'var(--bg-muted)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontFamily: 'var(--font-serif)',
                      fontSize: '2rem',
                    }}
                  >
                    {fromProfile.displayName.slice(0, 1)}
                  </div>
                )}

                <div>
                  {isRose ? (
                    <div className="rose-banner">
                      <Flame size={14} />
                      Pinned weekly Rose
                    </div>
                  ) : null}

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'baseline',
                      gap: '12px',
                      flexWrap: 'wrap',
                    }}
                  >
                    <h2 style={{ margin: 0, fontFamily: 'var(--font-serif)', fontSize: '1.45rem' }}>
                      {fromProfile.displayName}, {fromProfile.age}
                    </h2>
                    <span className="meta-chip" style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                      <MapPin size={14} />
                      {fromProfile.neighborhood}, {fromProfile.city}
                    </span>
                  </div>

                  <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                    {fromProfile.jobTitle} · {fromProfile.intent}
                  </div>

                  <div className="like-context-quote">
                    <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--accent)' }}>
                      They liked your {interaction.targetItemType}: {interaction.targetQuestion}
                    </div>
                    <div style={{ marginTop: '4px', fontSize: '0.93rem' }}>
                      {interaction.targetSnippet}
                    </div>
                  </div>

                  {interaction.comment ? (
                    <div className="like-note-bubble">&ldquo;{interaction.comment}&rdquo;</div>
                  ) : null}

                  <div style={{ display: 'grid', gap: '10px', marginTop: '14px' }}>
                    <input
                      className="field-input"
                      type="text"
                      placeholder={`Reply to ${fromProfile.displayName} (optional)...`}
                      value={replyDrafts[interaction.id] ?? ''}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({
                          ...prev,
                          [interaction.id]: e.target.value,
                        }))
                      }
                    />
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '12px',
                      }}
                    >
                      <button
                        type="button"
                        className="btn btn-secondary"
                        disabled={busyId === interaction.id}
                        onClick={() => void handleRespond({ interaction, fromProfile }, 'dismiss')}
                      >
                        <X size={16} />
                        Pass
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={busyId === interaction.id}
                        onClick={() => void handleRespond({ interaction, fromProfile }, 'match')}
                      >
                        {interaction.comment ? <MessageCircle size={16} /> : <Heart size={16} />}
                        Match &amp; open chat
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

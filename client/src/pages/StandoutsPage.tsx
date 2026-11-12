import { Flame, MapPin } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { MatchNoteModal, type TargetInteractionContext } from '../components/MatchNoteModal';
import { useAuth } from '../context/AuthContext';
import { apiClient } from '../lib/apiClient';
import { safeMediaUrl } from '../lib/sanitize';
import type { Profile } from '../types';

interface StandoutsPageProps {
  onCountsChanged: () => void;
  onGoToMatches: () => void;
}

export function StandoutsPage({ onCountsChanged, onGoToMatches }: StandoutsPageProps) {
  const { user, setUser } = useAuth();
  const [standouts, setStandouts] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalTarget, setModalTarget] = useState<TargetInteractionContext | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const loadStandouts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiClient.getStandouts();
      setStandouts(data.standouts);
      if (user) {
        setUser({ ...user, rosesRemaining: data.rosesRemaining });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load Standouts.');
    } finally {
      setLoading(false);
    }
  }, [setUser, user]);

  useEffect(() => {
    void loadStandouts();
    // Load once when entering Standouts
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmitRose = async (_kind: 'like' | 'rose', comment: string) => {
    if (!modalTarget || !user) return;
    const res = await apiClient.sendInteraction({
      toUserId: modalTarget.targetUser.id,
      targetItemId: modalTarget.targetItemId,
      kind: 'rose',
      comment,
    });
    setUser({ ...user, rosesRemaining: res.rosesRemaining });
    setModalTarget(null);
    onCountsChanged();

    if (res.status === 'matched') {
      setStandouts((prev) => prev.filter((item) => item.id !== modalTarget.targetUser.id));
      setNotice(`Matched with ${modalTarget.targetUser.displayName}. Opening chat.`);
      onGoToMatches();
    } else {
      setNotice(
        `Sent your Rose to ${modalTarget.targetUser.displayName}. It sits pinned at the top of their Likes queue.`,
      );
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Standouts</h1>
          <p className="page-lead">
            Profiles picked for thoughtful answers. Standard likes are turned off here, so send a
            Rose directly to the prompt that grabbed you.
          </p>
        </div>
        <span className="rose-pill">
          <Flame size={15} />
          {user?.rosesRemaining ?? 0} weekly {user?.rosesRemaining === 1 ? 'Rose' : 'Roses'} available
        </span>
      </div>

      {notice ? <div className="banner-success">{notice}</div> : null}
      {error ? <div className="banner-error">{error}</div> : null}

      {loading ? (
        <div className="empty-state">Loading Standouts...</div>
      ) : standouts.length === 0 ? (
        <div className="empty-state">
          <h2 style={{ margin: '0 0 8px', fontFamily: 'var(--font-serif)' }}>
            No Standouts waiting right now
          </h2>
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
            Check Discover or respond to people already waiting in Likes you.
          </p>
        </div>
      ) : (
        <div className="standouts-grid">
          {standouts.map((profile) => {
            const heroPrompt = profile.prompts[0];
            const heroPhoto = profile.photos[0];
            const targetId = heroPrompt?.id ?? heroPhoto?.id ?? '';
            const targetQuestion = heroPrompt?.question ?? 'Photo caption';
            const targetSnippet = heroPrompt?.answer ?? heroPhoto?.caption ?? '';

            return (
              <article key={profile.id} className="standout-card">
                {heroPhoto ? (
                  <img
                    className="standout-photo"
                    src={safeMediaUrl(heroPhoto.url)}
                    alt={`${profile.displayName} portrait`}
                  />
                ) : null}

                <div className="standout-body">
                  <div>
                    <h2 style={{ margin: '0 0 4px', fontFamily: 'var(--font-serif)', fontSize: '1.35rem' }}>
                      {profile.displayName}, {profile.age}
                    </h2>
                    <div className="meta-chip" style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                      <MapPin size={14} />
                      {profile.neighborhood}, {profile.city}
                    </div>
                  </div>

                  {heroPrompt ? (
                    <div
                      style={{
                        padding: '12px 14px',
                        borderRadius: 'var(--radius-sm)',
                        backgroundColor: 'var(--bg-muted)',
                      }}
                    >
                      <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--accent)', marginBottom: '4px' }}>
                        {heroPrompt.question}
                      </div>
                      <p className="standout-prompt-quote">{heroPrompt.answer}</p>
                    </div>
                  ) : null}

                  <div style={{ marginTop: 'auto', paddingTop: '6px' }}>
                    <button
                      type="button"
                      className="btn btn-rose"
                      style={{ width: '100%' }}
                      disabled={(user?.rosesRemaining ?? 0) <= 0 || !targetId}
                      onClick={() =>
                        setModalTarget({
                          targetUser: profile,
                          targetItemId: targetId,
                          targetQuestion,
                          targetSnippet,
                          defaultKind: 'rose',
                          roseOnly: true,
                        })
                      }
                    >
                      <Flame size={16} />
                      {(user?.rosesRemaining ?? 0) > 0 ? 'Send Rose on prompt' : 'No Roses left'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {modalTarget && user ? (
        <MatchNoteModal
          context={modalTarget}
          rosesRemaining={user.rosesRemaining}
          onClose={() => setModalTarget(null)}
          onSubmit={handleSubmitRose}
        />
      ) : null}
    </div>
  );
}

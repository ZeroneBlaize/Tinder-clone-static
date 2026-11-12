import { Briefcase, Flame, GraduationCap, Heart, Layers, MapPin, Rows3, Ruler, SkipForward } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { MatchNoteModal, type TargetInteractionContext } from '../components/MatchNoteModal';
import { SwipeDeck } from '../components/SwipeDeck';
import { useAuth } from '../context/AuthContext';
import { apiClient } from '../lib/apiClient';
import { safeMediaUrl } from '../lib/sanitize';
import type { Profile } from '../types';

interface DiscoverPageProps {
  onCountsChanged: () => void;
  onGoToMatches: () => void;
}

export function DiscoverPage({ onCountsChanged, onGoToMatches }: DiscoverPageProps) {
  const { user, setUser } = useAuth();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [ignoreDealbreakers, setIgnoreDealbreakers] = useState(false);
  const [viewMode, setViewMode] = useState<'story' | 'swipe'>('story');
  const [modalTarget, setModalTarget] = useState<TargetInteractionContext | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Editable dealbreakers
  const [minAge, setMinAge] = useState(user?.dealbreakers.minAge ?? 24);
  const [maxAge, setMaxAge] = useState(user?.dealbreakers.maxAge ?? 35);
  const [sameCityOnly, setSameCityOnly] = useState(user?.dealbreakers.sameCityOnly ?? true);
  const [savingFilters, setSavingFilters] = useState(false);

  const loadFeed = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiClient.getDiscover(ignoreDealbreakers);
      setProfiles(data.profiles);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load profiles.');
    } finally {
      setLoading(false);
    }
  }, [ignoreDealbreakers]);

  useEffect(() => {
    void loadFeed();
  }, [loadFeed]);

  const activeProfile = profiles[0] ?? null;

  const handlePass = async (profile: Profile) => {
    setNotice('');
    setError('');
    try {
      await apiClient.sendInteraction({
        toUserId: profile.id,
        kind: 'pass',
      });
      setProfiles((prev) => prev.filter((item) => item.id !== profile.id));
      onCountsChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not skip profile.');
    }
  };

  const handleSaveDealbreakers = async () => {
    setSavingFilters(true);
    setError('');
    setNotice('');
    try {
      const res = await apiClient.updateProfile({
        dealbreakers: {
          minAge: Number(minAge),
          maxAge: Number(maxAge),
          sameCityOnly,
          preferredIntent: user?.dealbreakers.preferredIntent ?? 'Any',
        },
      });
      setUser(res.user);
      setNotice('Updated your Discover filters.');
      await loadFeed();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update filters.');
    } finally {
      setSavingFilters(false);
    }
  };

  const handleSubmitNote = async (kind: 'like' | 'rose', comment: string) => {
    if (!modalTarget || !user) return;
    const res = await apiClient.sendInteraction({
      toUserId: modalTarget.targetUser.id,
      targetItemId: modalTarget.targetItemId,
      kind,
      comment,
    });
    setUser({ ...user, rosesRemaining: res.rosesRemaining });
    setProfiles((prev) => prev.filter((item) => item.id !== modalTarget.targetUser.id));
    setModalTarget(null);
    onCountsChanged();

    if (res.status === 'matched') {
      setNotice(`Matched with ${modalTarget.targetUser.displayName}. Open Matches to chat.`);
      onGoToMatches();
    } else {
      setNotice(
        `Sent your ${kind === 'rose' ? 'Rose' : 'like'} on ${modalTarget.targetUser.displayName}'s ${modalTarget.targetQuestion.toLowerCase()}.`,
      );
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Discover</h1>
          <p className="page-lead">
            Read through each photo and prompt, or switch to Swipe deck for quick decisions.
          </p>
        </div>
        <div className="discover-header-tools">
          <div className="view-mode-toggle" role="tablist" aria-label="Discover layout">
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'story'}
              className={`view-mode-btn ${viewMode === 'story' ? 'is-active' : ''}`}
              onClick={() => setViewMode('story')}
            >
              <Rows3 size={15} />
              Story view
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'swipe'}
              className={`view-mode-btn ${viewMode === 'swipe' ? 'is-active' : ''}`}
              onClick={() => setViewMode('swipe')}
            >
              <Layers size={15} />
              Swipe deck
            </button>
          </div>
          {profiles.length > 0 ? (
            <span className="intent-tag">
              {profiles.length} {profiles.length === 1 ? 'profile' : 'profiles'} in your queue
            </span>
          ) : null}
        </div>
      </div>

      {notice ? <div className="banner-success">{notice}</div> : null}
      {error ? <div className="banner-error">{error}</div> : null}

      <div className="discover-layout">
        <div>
          {loading ? (
            <div className="empty-state">Loading profiles near you...</div>
          ) : !activeProfile ? (
            <div className="empty-state">
              <h2 style={{ margin: '0 0 8px', fontFamily: 'var(--font-serif)' }}>
                You reached the end of today&apos;s stack
              </h2>
              <p style={{ margin: '0 0 18px', color: 'var(--text-secondary)' }}>
                Relax your dealbreaker range or check Standouts and incoming likes.
              </p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setIgnoreDealbreakers((prev) => !prev)}
              >
                {ignoreDealbreakers ? 'Re-enable my dealbreakers' : 'Show everyone regardless of filters'}
              </button>
            </div>
          ) : viewMode === 'swipe' ? (
            <SwipeDeck
              profiles={profiles}
              rosesRemaining={user?.rosesRemaining ?? 0}
              modalOpen={Boolean(modalTarget)}
              onPass={handlePass}
              onOpenNote={(profile, kind) => {
                const targetPrompt = profile.prompts[0];
                const targetPhoto = profile.photos[0];
                setModalTarget({
                  targetUser: profile,
                  targetItemId: targetPrompt?.id ?? targetPhoto?.id ?? 'profile',
                  targetQuestion: targetPrompt?.question ?? 'Photo caption',
                  targetSnippet:
                    targetPrompt?.answer ?? targetPhoto?.caption ?? `${profile.displayName}'s profile`,
                  defaultKind: kind,
                });
              }}
            />
          ) : (
            <article className="profile-stream" aria-label={`${activeProfile.displayName} profile`}>
              <div className="profile-banner">
                <div>
                  <h2 className="profile-name">
                    {activeProfile.displayName}, {activeProfile.age}
                  </h2>
                  <div className="profile-meta-line">
                    <span className="meta-chip">
                      <MapPin size={14} />
                      {activeProfile.neighborhood}, {activeProfile.city}
                    </span>
                    <span className="meta-chip">
                      <Briefcase size={14} />
                      {activeProfile.jobTitle}
                    </span>
                  </div>
                </div>
                <span className="intent-tag">{activeProfile.intent}</span>
              </div>

              <div className="profile-nodes">
                {activeProfile.photos.map((photo) => (
                  <div key={photo.id} className="photo-node">
                    <img
                      className="photo-node-media"
                      src={safeMediaUrl(photo.url)}
                      alt={photo.caption || activeProfile.displayName}
                    />
                    <div className="photo-node-footer">
                      <p className="photo-caption">{photo.caption}</p>
                      <div style={{ display: 'flex', gap: '8px', flexShrink: 0 }}>
                        <button
                          type="button"
                          className="btn-icon"
                          title={`Send a Rose on ${activeProfile.displayName}'s photo`}
                          disabled={(user?.rosesRemaining ?? 0) <= 0}
                          onClick={() =>
                            setModalTarget({
                              targetUser: activeProfile,
                              targetItemId: photo.id,
                              targetQuestion: 'Photo caption',
                              targetSnippet: photo.caption || `${activeProfile.displayName}'s photo`,
                              defaultKind: 'rose',
                            })
                          }
                        >
                          <Flame size={17} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-primary"
                          onClick={() =>
                            setModalTarget({
                              targetUser: activeProfile,
                              targetItemId: photo.id,
                              targetQuestion: 'Photo caption',
                              targetSnippet: photo.caption || `${activeProfile.displayName}'s photo`,
                              defaultKind: 'like',
                            })
                          }
                        >
                          <Heart size={16} />
                          Like photo
                        </button>
                      </div>
                    </div>
                  </div>
                ))}

                <div className="profile-vitals-strip">
                  <span className="meta-chip">
                    <GraduationCap size={15} />
                    {activeProfile.education}
                  </span>
                  <span className="meta-chip">
                    <Ruler size={15} />
                    {activeProfile.height}
                  </span>
                  <span className="meta-chip">@{activeProfile.handle}</span>
                </div>

                {activeProfile.prompts.map((prompt) => (
                  <div key={prompt.id} className="prompt-node">
                    <h3 className="prompt-question">{prompt.question}</h3>
                    <p className="prompt-answer">{prompt.answer}</p>
                    <div className="node-actions">
                      <button
                        type="button"
                        className="btn btn-secondary"
                        disabled={(user?.rosesRemaining ?? 0) <= 0}
                        onClick={() =>
                          setModalTarget({
                            targetUser: activeProfile,
                            targetItemId: prompt.id,
                            targetQuestion: prompt.question,
                            targetSnippet: prompt.answer,
                            defaultKind: 'rose',
                          })
                        }
                      >
                        <Flame size={15} />
                        Send Rose
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() =>
                          setModalTarget({
                            targetUser: activeProfile,
                            targetItemId: prompt.id,
                            targetQuestion: prompt.question,
                            targetSnippet: prompt.answer,
                            defaultKind: 'like',
                          })
                        }
                      >
                        <Heart size={15} />
                        Reply &amp; like
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div
                style={{
                  padding: '16px 24px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  backgroundColor: 'var(--bg-canvas)',
                }}
              >
                <span style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                  Not feeling a conversation? Move to the next profile quietly.
                </span>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => void handlePass(activeProfile)}
                >
                  <SkipForward size={16} />
                  Skip profile
                </button>
              </div>
            </article>
          )}
        </div>

        <aside className="sidebar-card" aria-label="Discover dealbreakers">
          <h2 className="sidebar-title">Your dealbreakers</h2>
          <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
            Filter who shows up in Discover. Saved preferences persist to your account.
          </p>

          <div className="field-row-2">
            <label className="field-label">
              Min age
              <input
                className="field-input"
                type="number"
                min={18}
                max={99}
                value={minAge}
                onChange={(e) => setMinAge(Number(e.target.value))}
              />
            </label>
            <label className="field-label">
              Max age
              <input
                className="field-input"
                type="number"
                min={18}
                max={99}
                value={maxAge}
                onChange={(e) => setMaxAge(Number(e.target.value))}
              />
            </label>
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem' }}>
            <input
              type="checkbox"
              checked={sameCityOnly}
              onChange={(e) => setSameCityOnly(e.target.checked)}
            />
            Same city only ({user?.city})
          </label>

          <button
            type="button"
            className="btn btn-dark"
            disabled={savingFilters}
            onClick={() => void handleSaveDealbreakers()}
          >
            {savingFilters ? 'Saving...' : 'Apply dealbreakers'}
          </button>

          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => setIgnoreDealbreakers((prev) => !prev)}
          >
            {ignoreDealbreakers ? 'Showing unfiltered feed' : 'Temporarily browse everyone'}
          </button>
        </aside>
      </div>

      {modalTarget && user ? (
        <MatchNoteModal
          context={modalTarget}
          rosesRemaining={user.rosesRemaining}
          onClose={() => setModalTarget(null)}
          onSubmit={handleSubmitNote}
        />
      ) : null}
    </div>
  );
}

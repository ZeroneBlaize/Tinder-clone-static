import { Briefcase, Flame, Heart, MapPin, RotateCcw, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { safeMediaUrl } from '../lib/sanitize';
import type { Profile } from '../types';

interface SwipeDeckProps {
  profiles: Profile[];
  rosesRemaining: number;
  modalOpen: boolean;
  onPass: (profile: Profile) => Promise<void>;
  onOpenNote: (profile: Profile, kind: 'like' | 'rose') => void;
}

const SWIPE_COMMIT_X = 96;
const SWIPE_COMMIT_UP = -84;

export function SwipeDeck({
  profiles,
  rosesRemaining,
  modalOpen,
  onPass,
  onOpenNote,
}: SwipeDeckProps) {
  const current = profiles[0] ?? null;
  const nextProfile = profiles[1] ?? null;

  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [leaving, setLeaving] = useState<'left' | 'right' | 'up' | null>(null);
  const pointerStartRef = useRef<{ id: number; x: number; y: number } | null>(null);

  useEffect(() => {
    setOffset({ x: 0, y: 0 });
    setDragging(false);
    setLeaving(null);
    pointerStartRef.current = null;
  }, [current?.id]);

  const commitSwipe = useCallback(
    async (direction: 'left' | 'right' | 'up') => {
      if (!current || leaving) return;
      if (direction === 'up' && rosesRemaining <= 0) {
        setOffset({ x: 0, y: 0 });
        return;
      }

      if (direction === 'left') {
        setLeaving('left');
        setOffset({ x: -380, y: 24 });
        window.setTimeout(() => {
          void onPass(current);
        }, 180);
        return;
      }

      // Snap card smoothly and open contextual Like / Rose composer
      setOffset({ x: 0, y: 0 });
      onOpenNote(current, direction === 'up' ? 'rose' : 'like');
    },
    [current, leaving, onOpenNote, onPass, rosesRemaining],
  );

  useEffect(() => {
    if (!current || modalOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        void commitSwipe('left');
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        void commitSwipe('right');
      } else if (event.key === 'ArrowUp' && rosesRemaining > 0) {
        event.preventDefault();
        void commitSwipe('up');
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [commitSwipe, current, modalOpen, rosesRemaining]);

  if (!current) return null;

  const leadPhoto = current.photos[0];
  const leadPrompt = current.prompts[0];

  const intentSignal: 'left' | 'right' | 'up' | null =
    offset.y < -52 && Math.abs(offset.x) < 70
      ? 'up'
      : offset.x <= -28
        ? 'left'
        : offset.x >= 28
          ? 'right'
          : null;

  const stampOpacity =
    intentSignal === 'up'
      ? Math.min(1, Math.abs(offset.y) / 90)
      : intentSignal
        ? Math.min(1, Math.abs(offset.x) / 96)
        : 0;

  return (
    <div className="swipe-stage">
      <div className="swipe-stack" role="region" aria-label="Swipe deck">
        {nextProfile ? (
          <div className="swipe-card is-underneath" aria-hidden="true">
            {nextProfile.photos[0] ? (
              <img
                className="swipe-card-photo"
                src={safeMediaUrl(nextProfile.photos[0].url)}
                alt=""
              />
            ) : null}
          </div>
        ) : null}

        <article
          className={`swipe-card is-top ${dragging ? 'is-dragging' : ''} ${leaving ? 'is-leaving' : ''}`}
          style={{
            transform: `translate3d(${offset.x}px, ${offset.y}px, 0) rotate(${offset.x * 0.045}deg)`,
          }}
          onPointerDown={(e) => {
            if (leaving || (e.target as HTMLElement).closest('button')) return;
            pointerStartRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
            setDragging(true);
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!dragging || !pointerStartRef.current || pointerStartRef.current.id !== e.pointerId) {
              return;
            }
            const dx = e.clientX - pointerStartRef.current.x;
            const dy = e.clientY - pointerStartRef.current.y;
            setOffset({ x: dx, y: Math.min(40, dy) });
          }}
          onPointerUp={(e) => {
            if (!dragging || !pointerStartRef.current || pointerStartRef.current.id !== e.pointerId) {
              return;
            }
            setDragging(false);
            pointerStartRef.current = null;
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
              e.currentTarget.releasePointerCapture(e.pointerId);
            }

            if (offset.x <= -SWIPE_COMMIT_X) {
              void commitSwipe('left');
            } else if (offset.x >= SWIPE_COMMIT_X) {
              void commitSwipe('right');
            } else if (offset.y <= SWIPE_COMMIT_UP && rosesRemaining > 0) {
              void commitSwipe('up');
            } else {
              setOffset({ x: 0, y: 0 });
            }
          }}
          onPointerCancel={() => {
            setDragging(false);
            pointerStartRef.current = null;
            setOffset({ x: 0, y: 0 });
          }}
        >
          {intentSignal === 'right' ? (
            <span className="swipe-stamp is-like" style={{ opacity: stampOpacity }}>
              LIKE
            </span>
          ) : null}
          {intentSignal === 'left' ? (
            <span className="swipe-stamp is-pass" style={{ opacity: stampOpacity }}>
              PASS
            </span>
          ) : null}
          {intentSignal === 'up' ? (
            <span className="swipe-stamp is-rose" style={{ opacity: stampOpacity }}>
              ROSE
            </span>
          ) : null}

          <div className="swipe-photo-wrap">
            {leadPhoto ? (
              <img
                className="swipe-card-photo"
                src={safeMediaUrl(leadPhoto.url)}
                alt={leadPhoto.caption || current.displayName}
                draggable={false}
              />
            ) : null}
            <span className="swipe-intent-pill">{current.intent}</span>
          </div>

          <div className="swipe-card-body">
            <div className="swipe-card-head">
              <h2 className="profile-name">
                {current.displayName}, {current.age}
              </h2>
              <div className="profile-meta-line">
                <span className="meta-chip">
                  <MapPin size={14} />
                  {current.neighborhood}, {current.city}
                </span>
                <span className="meta-chip">
                  <Briefcase size={14} />
                  {current.jobTitle}
                </span>
              </div>
            </div>

            {leadPrompt ? (
              <div className="swipe-prompt-preview">
                <p className="prompt-question">{leadPrompt.question}</p>
                <p className="swipe-prompt-answer">{leadPrompt.answer}</p>
              </div>
            ) : null}
          </div>
        </article>
      </div>

      <div className="swipe-dock" role="group" aria-label="Swipe actions">
        <button
          type="button"
          className="swipe-action-btn is-pass"
          onClick={() => void commitSwipe('left')}
          aria-label={`Pass on ${current.displayName}`}
          title="Swipe left or press Left Arrow to Pass"
        >
          <X size={22} />
        </button>

        <button
          type="button"
          className="swipe-action-btn is-reset"
          onClick={() => setOffset({ x: 0, y: 0 })}
          aria-label="Center card"
          title="Reset drag position"
        >
          <RotateCcw size={17} />
        </button>

        <button
          type="button"
          className="swipe-action-btn is-rose"
          disabled={rosesRemaining <= 0}
          onClick={() => void commitSwipe('up')}
          aria-label={`Send Rose to ${current.displayName}`}
          title={rosesRemaining > 0 ? 'Swipe up or press Up Arrow to send Rose' : 'Weekly Roses used'}
        >
          <Flame size={21} />
        </button>

        <button
          type="button"
          className="swipe-action-btn is-like"
          onClick={() => void commitSwipe('right')}
          aria-label={`Reply and like ${current.displayName}`}
          title="Swipe right or press Right Arrow to Reply & Like"
        >
          <Heart size={22} />
        </button>
      </div>

      <p className="swipe-hint">
        Drag card left to Pass, right to Like with a note, or up to send a Rose. Keyboard arrows
        work too.
      </p>
    </div>
  );
}

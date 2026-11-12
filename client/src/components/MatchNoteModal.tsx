import { Flame, Heart, X } from 'lucide-react';
import { useState } from 'react';
import type { Profile } from '../types';

export interface TargetInteractionContext {
  targetUser: Profile;
  targetItemId: string;
  targetQuestion: string;
  targetSnippet: string;
  defaultKind: 'like' | 'rose';
  roseOnly?: boolean;
}

interface MatchNoteModalProps {
  context: TargetInteractionContext;
  rosesRemaining: number;
  onClose: () => void;
  onSubmit: (kind: 'like' | 'rose', comment: string) => Promise<void>;
}

export function MatchNoteModal({
  context,
  rosesRemaining,
  onClose,
  onSubmit,
}: MatchNoteModalProps) {
  const [kind, setKind] = useState<'like' | 'rose'>(
    context.roseOnly ? 'rose' : context.defaultKind,
  );
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const openerSuggestions = [
    `What made you pick that spot in ${context.targetUser.neighborhood}?`,
    'Does that ritual hold up on rainy weeks too?',
    'Wait, give me your honest rating out of 10 on this.',
  ];

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await onSubmit(kind, comment);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send note.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Send reply note">
      <div className="modal-sheet">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '12px',
          }}
        >
          <h2 style={{ margin: 0, fontFamily: 'var(--font-serif)', fontSize: '1.35rem' }}>
            Reply to {context.targetUser.displayName}
          </h2>
          <button
            type="button"
            className="btn-icon"
            onClick={onClose}
            aria-label="Close reply modal"
          >
            <X size={18} />
          </button>
        </div>

        <div className="like-context-quote">
          <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--accent)' }}>
            {context.targetQuestion}
          </div>
          <div style={{ marginTop: '4px', fontSize: '0.94rem' }}>{context.targetSnippet}</div>
        </div>

        {error ? <div className="banner-error">{error}</div> : null}

        <form onSubmit={handleSubmit} className="field-grid">
          {!context.roseOnly ? (
            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                type="button"
                className={`btn ${kind === 'like' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setKind('like')}
                style={{ flex: 1 }}
              >
                <Heart size={16} />
                Standard like
              </button>
              <button
                type="button"
                className={`btn ${kind === 'rose' ? 'btn-rose' : 'btn-secondary'}`}
                onClick={() => setKind('rose')}
                disabled={rosesRemaining <= 0}
                style={{ flex: 1 }}
              >
                <Flame size={16} />
                Rose ({rosesRemaining} left)
              </button>
            </div>
          ) : (
            <div className="rose-banner">
              <Flame size={14} />
              Standouts accept weekly Roses only ({rosesRemaining} left)
            </div>
          )}

          <label className="field-label">
            Add an opening note (optional, gets more replies)
            <textarea
              className="field-textarea"
              placeholder="Write one specific question or reaction..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              maxLength={240}
            />
          </label>

          <div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              Quick starter ideas
            </div>
            <div className="opener-chips">
              {openerSuggestions.map((idea) => (
                <button
                  key={idea}
                  type="button"
                  className="opener-chip"
                  onClick={() => setComment(idea)}
                >
                  {idea}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button
              type="submit"
              className={`btn ${kind === 'rose' ? 'btn-rose' : 'btn-primary'}`}
              disabled={submitting || (kind === 'rose' && rosesRemaining <= 0)}
            >
              {submitting
                ? 'Sending...'
                : kind === 'rose'
                  ? 'Send Rose & note'
                  : 'Send like & note'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

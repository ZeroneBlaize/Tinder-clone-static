import { Check, Sparkles, Trash2, Upload } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { apiClient } from '../lib/apiClient';
import { safeMediaUrl } from '../lib/sanitize';
import type { DatingIntent, PromptItem, WlahPromptAudit } from '../types';

export function ProfilePage() {
  const { user, setUser } = useAuth();
  const [promptBank, setPromptBank] = useState<string[]>([]);

  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [city, setCity] = useState(user?.city ?? '');
  const [neighborhood, setNeighborhood] = useState(user?.neighborhood ?? '');
  const [jobTitle, setJobTitle] = useState(user?.jobTitle ?? '');
  const [education, setEducation] = useState(user?.education ?? '');
  const [height, setHeight] = useState(user?.height ?? '');
  const [intent, setIntent] = useState<DatingIntent>(user?.intent ?? 'Intentional dating');
  const [prompts, setPrompts] = useState<PromptItem[]>(user?.prompts ?? []);

  const [audits, setAudits] = useState<Record<string, WlahPromptAudit>>({});
  const [coachingId, setCoachingId] = useState<string | null>(null);

  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoCaption, setPhotoCaption] = useState('');
  const [uploading, setUploading] = useState(false);

  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    void apiClient.getPromptsBank().then((res) => setPromptBank(res.prompts)).catch(() => undefined);
  }, []);

  if (!user) return null;

  const handleSaveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setNotice('');
    setError('');
    try {
      const res = await apiClient.updateProfile({
        displayName,
        city,
        neighborhood,
        jobTitle,
        education,
        height,
        intent,
        prompts,
      });
      setUser(res.user);
      setPrompts(res.user.prompts);
      setNotice('Saved your profile and prompt updates.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleRunWlahCoach = async (prompt: PromptItem) => {
    setCoachingId(prompt.id);
    setError('');
    try {
      const audit = await apiClient.coachPrompt(prompt.question, prompt.answer);
      setAudits((prev) => ({ ...prev, [prompt.id]: audit }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Prompt check failed.');
    } finally {
      setCoachingId(null);
    }
  };

  const handlePhotoUpload = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!photoFile) return;
    setUploading(true);
    setError('');
    setNotice('');
    try {
      const res = await apiClient.uploadPhoto(photoFile, photoCaption);
      setUser(res.user);
      setPhotoFile(null);
      setPhotoCaption('');
      setNotice('Photo verified and added to your profile.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleDeletePhoto = async (photoId: string) => {
    setError('');
    setNotice('');
    try {
      const res = await apiClient.deletePhoto(photoId);
      setUser(res.user);
      setNotice('Removed photo from your profile.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove photo.');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Your profile</h1>
          <p className="page-lead">
            Tune your three written prompts with the WLAH human check, or add fresh photos.
          </p>
        </div>
        <span className="intent-tag">@{user.handle}</span>
      </div>

      {notice ? <div className="banner-success">{notice}</div> : null}
      {error ? <div className="banner-error">{error}</div> : null}

      <div className="profile-editor-grid">
        <form onSubmit={handleSaveProfile} className="sidebar-card">
          <h2 className="sidebar-title">Written prompts &amp; basics</h2>

          <div className="field-row-2">
            <label className="field-label">
              First name
              <input
                className="field-input"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
              />
            </label>
            <label className="field-label">
              Dating intent
              <select
                className="field-select"
                value={intent}
                onChange={(e) => setIntent(e.target.value as DatingIntent)}
              >
                <option value="Intentional dating">Intentional dating</option>
                <option value="Long-term relationship">Long-term relationship</option>
                <option value="Figuring out dating goals">Figuring out dating goals</option>
              </select>
            </label>
          </div>

          <div className="field-row-2">
            <label className="field-label">
              City
              <input
                className="field-input"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                required
              />
            </label>
            <label className="field-label">
              Neighborhood
              <input
                className="field-input"
                type="text"
                value={neighborhood}
                onChange={(e) => setNeighborhood(e.target.value)}
              />
            </label>
          </div>

          <div className="field-row-2">
            <label className="field-label">
              Work
              <input
                className="field-input"
                type="text"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
              />
            </label>
            <label className="field-label">
              Education
              <input
                className="field-input"
                type="text"
                value={education}
                onChange={(e) => setEducation(e.target.value)}
              />
            </label>
          </div>

          <label className="field-label">
            Height
            <input
              className="field-input"
              type="text"
              value={height}
              onChange={(e) => setHeight(e.target.value)}
            />
          </label>

          {prompts.map((prompt, index) => {
            const audit = audits[prompt.id];
            return (
              <div
                key={prompt.id}
                style={{
                  paddingTop: '12px',
                  borderTop: '1px solid var(--border)',
                  display: 'grid',
                  gap: '8px',
                }}
              >
                <label className="field-label">
                  Prompt {index + 1}
                  <select
                    className="field-select"
                    value={prompt.question}
                    onChange={(e) =>
                      setPrompts((prev) =>
                        prev.map((item) =>
                          item.id === prompt.id ? { ...item, question: e.target.value } : item,
                        ),
                      )
                    }
                  >
                    {promptBank.includes(prompt.question) ? null : (
                      <option value={prompt.question}>{prompt.question}</option>
                    )}
                    {promptBank.map((q) => (
                      <option key={q} value={q}>
                        {q}
                      </option>
                    ))}
                  </select>
                </label>

                <textarea
                  className="field-textarea"
                  value={prompt.answer}
                  maxLength={260}
                  onChange={(e) =>
                    setPrompts((prev) =>
                      prev.map((item) =>
                        item.id === prompt.id ? { ...item, answer: e.target.value } : item,
                      ),
                    )
                  }
                />

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    {prompt.answer.length}/260 chars
                  </span>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={coachingId === prompt.id}
                    onClick={() => void handleRunWlahCoach(prompt)}
                  >
                    <Sparkles size={14} />
                    {coachingId === prompt.id ? 'Checking...' : 'WLAH human check'}
                  </button>
                </div>

                {audit ? (
                  <div className="coach-feedback">
                    <strong>
                      Human readability: {audit.score}/100 ({audit.verdict})
                    </strong>
                    <ul style={{ margin: '6px 0', paddingLeft: '18px' }}>
                      {audit.suggestions.map((tip) => (
                        <li key={tip}>{tip}</li>
                      ))}
                    </ul>
                    <div style={{ color: 'var(--text-secondary)' }}>
                      Example grounded angle: &ldquo;{audit.exampleRewrite}&rdquo;
                    </div>
                  </div>
                ) : null}
              </div>
            );
          })}

          <button type="submit" className="btn btn-primary" disabled={saving}>
            <Check size={16} />
            {saving ? 'Saving changes...' : 'Save profile updates'}
          </button>
        </form>

        <section className="sidebar-card" aria-label="Profile photos">
          <h2 className="sidebar-title">Photos ({user.photos.length}/6)</h2>
          <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
            Uploads are checked with JPEG, PNG, and WebP magic-byte verification up to 5 MB.
          </p>

          <div className="photo-thumb-grid">
            {user.photos.map((photo) => (
              <div key={photo.id} className="photo-thumb-card">
                <img
                  className="photo-thumb-img"
                  src={safeMediaUrl(photo.url)}
                  alt={photo.caption || user.displayName}
                />
                <div style={{ padding: '8px 10px' }}>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                    {photo.caption}
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    style={{ marginTop: '4px', padding: '4px 6px', fontSize: '0.78rem' }}
                    onClick={() => void handleDeletePhoto(photo.id)}
                  >
                    <Trash2 size={13} />
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>

          <form
            onSubmit={handlePhotoUpload}
            className="field-grid"
            style={{ paddingTop: '12px', borderTop: '1px solid var(--border)' }}
          >
            <label className="field-label">
              Choose photo (JPEG, PNG, WebP)
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
              />
            </label>

            <label className="field-label">
              Caption
              <input
                className="field-input"
                type="text"
                placeholder="Where this was taken or what is happening"
                value={photoCaption}
                onChange={(e) => setPhotoCaption(e.target.value)}
                maxLength={120}
              />
            </label>

            <button type="submit" className="btn btn-dark" disabled={uploading || !photoFile}>
              <Upload size={15} />
              {uploading ? 'Uploading...' : 'Upload photo'}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}

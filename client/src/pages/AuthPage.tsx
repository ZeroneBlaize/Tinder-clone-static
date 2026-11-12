import { Play, RotateCcw } from 'lucide-react';
import { useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import type { DatingIntent } from '../types';

export function AuthPage() {
  const { login, register } = useAuth();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  // Registration fields
  const [displayName, setDisplayName] = useState('');
  const [handle, setHandle] = useState('');
  const [email, setEmail] = useState('');
  const [age, setAge] = useState('27');
  const [city, setCity] = useState('Bengaluru');
  const [neighborhood, setNeighborhood] = useState('Indiranagar');
  const [jobTitle, setJobTitle] = useState('Designer');
  const [intent, setIntent] = useState<DatingIntent>('Intentional dating');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleReplay = () => {
    const el = videoRef.current;
    if (!el) return;
    el.currentTime = 0;
    void el.play();
  };

  const handleSignIn = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(identifier, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleDemoLogin = async (demoHandle: string) => {
    setError('');
    setBusy(true);
    try {
      await login(demoHandle, 'KindredDemo!2026');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo login failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSignUp = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await register({
        displayName,
        handle,
        email,
        password,
        age: Number(age) || 26,
        city,
        neighborhood,
        jobTitle,
        intent,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create profile.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-page">
      <header className="auth-header">
        <div className="brand-mark">
          <span className="brand-dot" aria-hidden="true" />
          <span className="brand-word">Kindred</span>
        </div>
        <span className="auth-kicker">Built for conversation starters, not rapid swiping</span>
      </header>

      <div className="auth-split">
        <section aria-label="Kindred launch reel">
          <div className="motion-stage">
            <div className="motion-video-frame">
              <video
                ref={videoRef}
                className="motion-video"
                src="/media/kindred-launch.mp4"
                autoPlay
                muted
                loop
                playsInline
                controls
              />
            </div>
            <div className="motion-caption-bar">
              <span>12s OpenMotion reel: pick one prompt, send one real note</span>
              <button type="button" className="btn btn-ghost" onClick={handleReplay}>
                <RotateCcw size={14} />
                Replay
              </button>
            </div>
          </div>

          <div className="auth-hero-copy">
            <h1 className="auth-title">Reply to a real thought, not just a photo.</h1>
            <p className="auth-subtitle">
              Every profile pairs candid portraits with three specific prompt answers. Tap any card
              to add a short note, or spend one weekly Rose on Standouts.
            </p>
          </div>
        </section>

        <section className="auth-panel" aria-label="Account access">
          <div className="auth-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signin'}
              className={`auth-tab-btn ${mode === 'signin' ? 'is-active' : ''}`}
              onClick={() => {
                setMode('signin');
                setError('');
              }}
            >
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              className={`auth-tab-btn ${mode === 'signup' ? 'is-active' : ''}`}
              onClick={() => {
                setMode('signup');
                setError('');
              }}
            >
              Create profile
            </button>
          </div>

          {error ? <div className="banner-error">{error}</div> : null}

          {mode === 'signin' ? (
            <form onSubmit={handleSignIn} className="field-grid">
              <label className="field-label">
                Handle or email
                <input
                  className="field-input"
                  type="text"
                  placeholder="@neha_kapoor or neha@kindred.local"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  required
                />
              </label>

              <label className="field-label">
                Password
                <input
                  className="field-input"
                  type="password"
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </label>

              <button type="submit" className="btn btn-primary" disabled={busy}>
                <Play size={16} />
                {busy ? 'Signing in...' : 'Sign in'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleSignUp} className="field-grid">
              <div className="field-row-2">
                <label className="field-label">
                  First name
                  <input
                    className="field-input"
                    type="text"
                    placeholder="Rohan"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    required
                  />
                </label>
                <label className="field-label">
                  Handle
                  <input
                    className="field-input"
                    type="text"
                    placeholder="rohan_b"
                    value={handle}
                    onChange={(e) => setHandle(e.target.value)}
                    required
                  />
                </label>
              </div>

              <div className="field-row-2">
                <label className="field-label">
                  Email
                  <input
                    className="field-input"
                    type="email"
                    placeholder="rohan@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </label>
                <label className="field-label">
                  Age
                  <input
                    className="field-input"
                    type="number"
                    min={18}
                    max={99}
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    required
                  />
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
                  Looking for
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
                  Neighborhood
                  <input
                    className="field-input"
                    type="text"
                    value={neighborhood}
                    onChange={(e) => setNeighborhood(e.target.value)}
                  />
                </label>
                <label className="field-label">
                  Work
                  <input
                    className="field-input"
                    type="text"
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                  />
                </label>
              </div>

              <label className="field-label">
                Password
                <input
                  className="field-input"
                  type="password"
                  placeholder="At least 8 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </label>

              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? 'Creating profile...' : 'Start with 3 starter prompts'}
              </button>
            </form>
          )}

          <div className="demo-box">
            <p className="demo-box-label">Try a pre-seeded demo account right away:</p>
            <div className="demo-actions">
              <button
                type="button"
                className="btn btn-secondary"
                disabled={busy}
                onClick={() => void handleDemoLogin('@neha_kapoor')}
              >
                Neha Kapoor
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={busy}
                onClick={() => void handleDemoLogin('@samir_patel')}
              >
                Samir Patel
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

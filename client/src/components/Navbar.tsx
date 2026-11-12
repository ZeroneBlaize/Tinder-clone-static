import { Compass, Flame, Heart, LogOut, MessageCircle, Sparkles, User } from 'lucide-react';
import type { AppTab, Profile } from '../types';

interface NavbarProps {
  user: Profile;
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  likesCount: number;
  matchesCount: number;
  onLogout: () => void;
}

export function Navbar({
  user,
  activeTab,
  onSelectTab,
  likesCount,
  matchesCount,
  onLogout,
}: NavbarProps) {
  return (
    <header className="top-nav">
      <div className="top-nav-inner">
        <button
          type="button"
          className="brand-mark"
          onClick={() => onSelectTab('discover')}
          aria-label="Kindred home"
        >
          <span className="brand-dot" aria-hidden="true" />
          <span className="brand-word">Kindred</span>
        </button>

        <nav className="nav-tabs" aria-label="Primary sections">
          <button
            type="button"
            className={`nav-tab ${activeTab === 'discover' ? 'is-active' : ''}`}
            onClick={() => onSelectTab('discover')}
          >
            <Compass size={16} />
            Discover
          </button>

          <button
            type="button"
            className={`nav-tab ${activeTab === 'standouts' ? 'is-active' : ''}`}
            onClick={() => onSelectTab('standouts')}
          >
            <Sparkles size={16} />
            Standouts
          </button>

          <button
            type="button"
            className={`nav-tab ${activeTab === 'likes' ? 'is-active' : ''}`}
            onClick={() => onSelectTab('likes')}
          >
            <Heart size={16} />
            Likes you
            {likesCount > 0 ? <span className="nav-badge">{likesCount}</span> : null}
          </button>

          <button
            type="button"
            className={`nav-tab ${activeTab === 'matches' ? 'is-active' : ''}`}
            onClick={() => onSelectTab('matches')}
          >
            <MessageCircle size={16} />
            Matches
            {matchesCount > 0 ? <span className="nav-badge">{matchesCount}</span> : null}
          </button>

          <button
            type="button"
            className={`nav-tab ${activeTab === 'profile' ? 'is-active' : ''}`}
            onClick={() => onSelectTab('profile')}
          >
            <User size={16} />
            Profile
          </button>
        </nav>

        <div className="nav-actions">
          <span className="rose-pill" title="Weekly Roses refresh automatically">
            <Flame size={15} />
            {user.rosesRemaining} {user.rosesRemaining === 1 ? 'Rose' : 'Roses'} left
          </span>

          <button
            type="button"
            className="btn btn-ghost"
            onClick={onLogout}
            title={`Signed in as @${user.handle}`}
          >
            <LogOut size={16} />
            Sign out
          </button>
        </div>
      </div>
    </header>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { Navbar } from './components/Navbar';
import { useAuth } from './context/AuthContext';
import { apiClient } from './lib/apiClient';
import { AuthPage } from './pages/AuthPage';
import { ChatPage } from './pages/ChatPage';
import { DiscoverPage } from './pages/DiscoverPage';
import { LikesPage } from './pages/LikesPage';
import { ProfilePage } from './pages/ProfilePage';
import { StandoutsPage } from './pages/StandoutsPage';
import type { AppTab } from './types';

function AuthenticatedWorkspace() {
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<AppTab>('discover');
  const [likesCount, setLikesCount] = useState(0);
  const [matchesCount, setMatchesCount] = useState(0);
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);

  const refreshCounts = useCallback(async () => {
    if (!user) return;
    try {
      const [likesRes, matchesRes] = await Promise.all([
        apiClient.getLikes(),
        apiClient.getMatches(),
      ]);
      setLikesCount(likesRes.likes.length);
      setMatchesCount(matchesRes.matches.length);
    } catch {
      // Non-blocking badge refresh
    }
  }, [user]);

  useEffect(() => {
    void refreshCounts();
  }, [refreshCounts]);

  if (!user) return null;

  return (
    <div className="app-shell">
      <Navbar
        user={user}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        likesCount={likesCount}
        matchesCount={matchesCount}
        onLogout={logout}
      />

      <main className="main-container">
        {activeTab === 'discover' ? (
          <DiscoverPage
            onCountsChanged={() => void refreshCounts()}
            onGoToMatches={() => setActiveTab('matches')}
          />
        ) : null}

        {activeTab === 'standouts' ? (
          <StandoutsPage
            onCountsChanged={() => void refreshCounts()}
            onGoToMatches={() => setActiveTab('matches')}
          />
        ) : null}

        {activeTab === 'likes' ? (
          <LikesPage
            onCountsChanged={() => void refreshCounts()}
            onMatched={(matchId) => {
              setSelectedMatchId(matchId);
              setActiveTab('matches');
            }}
          />
        ) : null}

        {activeTab === 'matches' ? <ChatPage initialMatchId={selectedMatchId} /> : null}

        {activeTab === 'profile' ? <ProfilePage /> : null}
      </main>
    </div>
  );
}

export default function App() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="app-shell" style={{ alignItems: 'center', justifyContent: 'center' }}>
        <p style={{ color: 'var(--text-secondary)' }}>Loading Kindred...</p>
      </div>
    );
  }

  return user ? <AuthenticatedWorkspace /> : <AuthPage />;
}

import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { mobileApi } from './src/lib/apiClient';
import { AuthScreen } from './src/screens/AuthScreen';
import { DiscoverScreen } from './src/screens/DiscoverScreen';
import { LikesScreen } from './src/screens/LikesScreen';
import { MatchesScreen } from './src/screens/MatchesScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { StandoutsScreen } from './src/screens/StandoutsScreen';
import { colors, fonts, radii } from './src/theme/tokens';
import type { AppTab } from './src/types';

function KindredShell() {
  const insets = useSafeAreaInsets();
  const { user, loading } = useAuth();
  const [activeTab, setActiveTab] = useState<AppTab>('discover');
  const [likesCount, setLikesCount] = useState(0);
  const [matchesCount, setMatchesCount] = useState(0);
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);

  const refreshCounts = useCallback(async () => {
    if (!user) return;
    try {
      const [likesRes, matchesRes] = await Promise.all([
        mobileApi.getIncomingLikes(),
        mobileApi.getMatches(),
      ]);
      setLikesCount(likesRes.likes.length);
      setMatchesCount(matchesRes.matches.length);
    } catch {
      // ignore transient startup count fetch
    }
  }, [user]);

  useEffect(() => {
    void refreshCounts();
  }, [refreshCounts]);

  if (loading) {
    return (
      <View style={styles.loadingScreen}>
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  const tabs: Array<{
    key: AppTab;
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
    badge?: number;
  }> = [
    { key: 'discover', label: 'Discover', icon: 'compass-outline' },
    { key: 'standouts', label: 'Standouts', icon: 'sparkles-outline' },
    { key: 'likes', label: 'Likes you', icon: 'heart-outline', badge: likesCount },
    { key: 'matches', label: 'Matches', icon: 'chatbubble-outline', badge: matchesCount },
    { key: 'profile', label: 'Profile', icon: 'person-outline' },
  ];

  return (
    <View style={styles.shell}>
      <View style={[styles.topBar, { paddingTop: Math.max(insets.top, 10) }]}>
        <View style={styles.brandRow}>
          <View style={styles.brandDot} />
          <Text style={styles.brandWord}>Kindred</Text>
        </View>
        <View style={styles.rosePill}>
          <Ionicons name="flame" size={14} color={colors.accent} />
          <Text style={styles.rosePillText}>
            {user.rosesRemaining} {user.rosesRemaining === 1 ? 'Rose' : 'Roses'}
          </Text>
        </View>
      </View>

      <View style={styles.body}>
        {activeTab === 'discover' ? (
          <DiscoverScreen onMatchCreated={() => void refreshCounts()} />
        ) : null}
        {activeTab === 'standouts' ? (
          <StandoutsScreen onMatchCreated={() => void refreshCounts()} />
        ) : null}
        {activeTab === 'likes' ? (
          <LikesScreen
            onCountsChange={setLikesCount}
            onMatchOpened={(matchId) => {
              setSelectedMatchId(matchId);
              setActiveTab('matches');
              void refreshCounts();
            }}
          />
        ) : null}
        {activeTab === 'matches' ? (
          <MatchesScreen
            initialMatchId={selectedMatchId}
            onCountsChange={setMatchesCount}
          />
        ) : null}
        {activeTab === 'profile' ? <ProfileScreen /> : null}
      </View>

      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
        {tabs.map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <Pressable
              key={tab.key}
              style={[styles.tabBtn, isActive && styles.tabBtnActive]}
              onPress={() => {
                setActiveTab(tab.key);
                if (tab.key !== 'matches') {
                  setSelectedMatchId(null);
                }
              }}
            >
              <View style={styles.iconWrap}>
                <Ionicons
                  name={tab.icon}
                  size={19}
                  color={isActive ? colors.white : colors.textSecondary}
                />
                {tab.badge && tab.badge > 0 ? (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{tab.badge}</Text>
                  </View>
                ) : null}
              </View>
              <Text style={[styles.tabLabel, isActive && styles.tabLabelActive]}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="dark" />
        <KindredShell />
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loadingScreen: {
    flex: 1,
    backgroundColor: colors.bgCanvas,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shell: {
    flex: 1,
    backgroundColor: colors.bgCanvas,
  },
  topBar: {
    backgroundColor: colors.bgCanvas,
    borderBottomWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 16,
    paddingBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandDot: {
    width: 10,
    height: 10,
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
  },
  brandWord: {
    fontFamily: fonts.serif,
    fontSize: 22,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  rosePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.bgAccentTint,
    borderWidth: 1,
    borderColor: 'rgba(142, 59, 88, 0.22)',
  },
  rosePillText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.accent,
  },
  body: {
    flex: 1,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingTop: 8,
    paddingHorizontal: 8,
    backgroundColor: colors.bgCanvas,
    borderTopWidth: 1,
    borderColor: colors.border,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    borderRadius: radii.sm,
    gap: 2,
  },
  tabBtnActive: {
    backgroundColor: colors.textPrimary,
  },
  iconWrap: {
    position: 'relative',
    paddingHorizontal: 8,
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -2,
    minWidth: 16,
    height: 16,
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.white,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  tabLabelActive: {
    color: colors.white,
    fontWeight: '600',
  },
});

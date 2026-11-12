import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { MatchNoteSheet, type NoteTarget } from '../components/MatchNoteSheet';
import { useAuth } from '../context/AuthContext';
import { mobileApi, resolveMediaUrl } from '../lib/apiClient';
import { colors, fonts, radii } from '../theme/tokens';
import type { Profile } from '../types';

interface StandoutsScreenProps {
  onMatchCreated: () => void;
}

export function StandoutsScreen({ onMatchCreated }: StandoutsScreenProps) {
  const { refreshUser } = useAuth();
  const [standouts, setStandouts] = useState<Profile[]>([]);
  const [rosesRemaining, setRosesRemaining] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [noteTarget, setNoteTarget] = useState<NoteTarget | null>(null);

  const loadStandouts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await mobileApi.getStandouts();
      setStandouts(data.standouts);
      setRosesRemaining(data.rosesRemaining);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Standouts.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStandouts();
  }, [loadStandouts]);

  async function handleSendRose(comment: string) {
    if (!noteTarget) return;
    setBusy(true);
    setError(null);
    try {
      const res = await mobileApi.sendInteraction({
        toUserId: noteTarget.toUserId,
        targetItemId: noteTarget.targetItemId,
        kind: 'rose',
        comment,
      });
      setRosesRemaining(res.rosesRemaining);
      await refreshUser();
      setStandouts((prev) => prev.filter((item) => item.id !== noteTarget.toUserId));
      setNoteTarget(null);
      if (res.status === 'matched') {
        setMessage(`Matched with ${res.partner?.displayName ?? 'them'}.`);
        onMatchCreated();
      } else {
        setMessage('Rose sent. It sits pinned at the top of their Likes queue.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send Rose.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.pageTitle}>Standouts</Text>
          <Text style={styles.pageLead}>High-signal prompts and photos worth a weekly Rose.</Text>
        </View>
        <View style={styles.roseBadge}>
          <Ionicons name="flame" size={15} color={colors.roseGold} />
          <Text style={styles.roseBadgeText}>{rosesRemaining} left</Text>
        </View>
      </View>

      {message ? (
        <View style={styles.successBanner}>
          <Text style={styles.successText}>{message}</Text>
        </View>
      ) : null}

      {error ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      ) : standouts.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>No Standouts left right now</Text>
          <Text style={styles.emptyLead}>
            Check back after new profiles join or explore today's Discover stream.
          </Text>
        </View>
      ) : (
        standouts.map((profile) => {
          const leadPrompt = profile.prompts[0];
          const leadPhoto = profile.photos[0];
          const targetItemId = leadPrompt?.id ?? leadPhoto?.id ?? 'profile';
          return (
            <View key={profile.id} style={styles.card}>
              {leadPhoto ? (
                <Image
                  source={{ uri: resolveMediaUrl(leadPhoto.url) }}
                  style={styles.photo}
                  resizeMode="cover"
                />
              ) : null}
              <View style={styles.cardBody}>
                <Text style={styles.name}>
                  {profile.displayName}, {profile.age}
                </Text>
                <Text style={styles.meta}>
                  {profile.city} - {profile.jobTitle}
                </Text>

                {leadPrompt ? (
                  <View style={styles.promptBox}>
                    <Text style={styles.promptQ}>{leadPrompt.question}</Text>
                    <Text style={styles.promptA}>{leadPrompt.answer}</Text>
                  </View>
                ) : null}

                <Pressable
                  style={[styles.roseBtn, rosesRemaining <= 0 && styles.disabledBtn]}
                  disabled={rosesRemaining <= 0}
                  onPress={() =>
                    setNoteTarget({
                      toUserId: profile.id,
                      targetName: profile.displayName,
                      targetItemId,
                      targetType: leadPrompt ? 'prompt' : 'photo',
                      targetQuestion: leadPrompt?.question ?? 'Photo caption',
                      targetSnippet: leadPrompt?.answer ?? leadPhoto?.caption ?? '',
                      kind: 'rose',
                    })
                  }
                >
                  <Ionicons name="flame" size={16} color={colors.white} />
                  <Text style={styles.roseBtnText}>
                    {rosesRemaining > 0 ? 'Send Rose' : 'Weekly Roses used'}
                  </Text>
                </Pressable>
              </View>
            </View>
          );
        })
      )}

      <MatchNoteSheet
        target={noteTarget}
        busy={busy}
        onClose={() => setNoteTarget(null)}
        onSend={handleSendRose}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    paddingBottom: 28,
    maxWidth: 640,
    width: '100%',
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 16,
  },
  pageTitle: {
    fontFamily: fonts.serif,
    fontSize: 24,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  pageLead: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  roseBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.roseTint,
    borderWidth: 1,
    borderColor: 'rgba(178, 82, 41, 0.25)',
  },
  roseBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.roseGold,
  },
  successBanner: {
    backgroundColor: colors.successBg,
    borderRadius: radii.sm,
    padding: 12,
    marginBottom: 12,
  },
  successText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.success,
  },
  errorBanner: {
    backgroundColor: colors.dangerBg,
    borderRadius: radii.sm,
    padding: 12,
    marginBottom: 12,
  },
  errorText: {
    fontSize: 13,
    color: colors.danger,
  },
  centerBox: {
    paddingVertical: 60,
    alignItems: 'center',
  },
  emptyCard: {
    backgroundColor: colors.bgCard,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 24,
    alignItems: 'center',
  },
  emptyTitle: {
    fontFamily: fonts.serif,
    fontSize: 19,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 6,
  },
  emptyLead: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  card: {
    backgroundColor: colors.bgCard,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    marginBottom: 16,
  },
  photo: {
    width: '100%',
    height: 280,
    backgroundColor: colors.bgMuted,
  },
  cardBody: {
    padding: 16,
  },
  name: {
    fontFamily: fonts.serif,
    fontSize: 21,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  meta: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
    marginBottom: 12,
  },
  promptBox: {
    backgroundColor: colors.bgCanvas,
    borderRadius: radii.sm,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 14,
  },
  promptQ: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textMuted,
    marginBottom: 4,
  },
  promptA: {
    fontFamily: fonts.serif,
    fontSize: 17,
    lineHeight: 24,
    color: colors.textPrimary,
  },
  roseBtn: {
    backgroundColor: colors.roseGold,
    borderRadius: radii.pill,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  disabledBtn: {
    opacity: 0.5,
  },
  roseBtnText: {
    color: colors.white,
    fontSize: 14,
    fontWeight: '600',
  },
});

import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { mobileApi, resolveMediaUrl } from '../lib/apiClient';
import { colors, fonts, radii } from '../theme/tokens';
import type { IncomingLikeItem } from '../types';

interface LikesScreenProps {
  onCountsChange: (likes: number) => void;
  onMatchOpened: (matchId: string) => void;
}

export function LikesScreen({ onCountsChange, onMatchOpened }: LikesScreenProps) {
  const [likes, setLikes] = useState<IncomingLikeItem[]>([]);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadLikes = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await mobileApi.getIncomingLikes();
      setLikes(data.likes);
      onCountsChange(data.likes.length);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load incoming likes.');
    } finally {
      setLoading(false);
    }
  }, [onCountsChange]);

  useEffect(() => {
    void loadLikes();
  }, [loadLikes]);

  async function handleRespond(interactionId: string, action: 'match' | 'dismiss') {
    setBusyId(interactionId);
    setError(null);
    try {
      const replyText = replyDrafts[interactionId]?.trim();
      const res = await mobileApi.respondToLike(interactionId, action, replyText || undefined);
      setLikes((prev) => {
        const next = prev.filter((item) => item.interaction.id !== interactionId);
        onCountsChange(next.length);
        return next;
      });
      if (action === 'match' && res.match) {
        onMatchOpened(res.match.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update this like.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.header}>
        <Text style={styles.pageTitle}>Likes you</Text>
        <Text style={styles.pageLead}>
          Roses appear first. Reply to their note to start a chat.
        </Text>
      </View>

      {error ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      ) : likes.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>No waiting likes right now</Text>
          <Text style={styles.emptyLead}>
            When someone sends a Rose or replies to one of your prompts, it lands here.
          </Text>
        </View>
      ) : (
        likes.map(({ interaction, fromProfile }) => {
          const isRose = interaction.kind === 'rose';
          const photoUrl = resolveMediaUrl(fromProfile.photos[0]?.url);
          const draft = replyDrafts[interaction.id] ?? '';
          const busy = busyId === interaction.id;

          return (
            <View
              key={interaction.id}
              style={[styles.card, isRose && styles.roseCard]}
            >
              <View style={styles.topRow}>
                {photoUrl ? (
                  <Image source={{ uri: photoUrl }} style={styles.avatar} resizeMode="cover" />
                ) : null}
                <View style={{ flex: 1 }}>
                  <View style={styles.nameRow}>
                    <Text style={styles.name}>
                      {fromProfile.displayName}, {fromProfile.age}
                    </Text>
                    {isRose ? (
                      <View style={styles.roseBadge}>
                        <Ionicons name="flame" size={12} color={colors.roseGold} />
                        <Text style={styles.roseBadgeText}>Rose</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={styles.meta}>
                    {fromProfile.city} - {fromProfile.jobTitle}
                  </Text>
                </View>
              </View>

              <View style={styles.contextBox}>
                <Text style={styles.contextLabel}>
                  Liked your {interaction.targetItemType}:{' '}
                  {interaction.targetQuestion || 'Photo'}
                </Text>
                {interaction.targetSnippet ? (
                  <Text style={styles.contextSnippet} numberOfLines={2}>
                    "{interaction.targetSnippet}"
                  </Text>
                ) : null}
                {interaction.comment ? (
                  <Text style={styles.commentQuote}>
                    Note from {fromProfile.displayName}: "{interaction.comment}"
                  </Text>
                ) : null}
              </View>

              <TextInput
                style={styles.replyInput}
                value={draft}
                onChangeText={(value) =>
                  setReplyDrafts((prev) => ({ ...prev, [interaction.id]: value }))
                }
                placeholder={`Reply to ${fromProfile.displayName} (optional)...`}
                placeholderTextColor={colors.textMuted}
                maxLength={500}
              />

              <View style={styles.actionRow}>
                <Pressable
                  style={styles.dismissBtn}
                  onPress={() => void handleRespond(interaction.id, 'dismiss')}
                  disabled={busy}
                >
                  <Text style={styles.dismissBtnText}>Pass</Text>
                </Pressable>

                <Pressable
                  style={[styles.matchBtn, busy && styles.disabledBtn]}
                  onPress={() => void handleRespond(interaction.id, 'match')}
                  disabled={busy}
                >
                  <Text style={styles.matchBtnText}>
                    {busy ? 'Matching...' : 'Match & open chat'}
                  </Text>
                </Pressable>
              </View>
            </View>
          );
        })
      )}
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
    padding: 16,
    marginBottom: 14,
  },
  roseCard: {
    borderColor: 'rgba(178, 82, 41, 0.45)',
    backgroundColor: '#FFFDFB',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  avatar: {
    width: 62,
    height: 62,
    borderRadius: radii.md,
    backgroundColor: colors.bgMuted,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  name: {
    fontFamily: fonts.serif,
    fontSize: 20,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  roseBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.roseTint,
  },
  roseBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.roseGold,
  },
  meta: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  contextBox: {
    backgroundColor: colors.bgMuted,
    borderRadius: radii.sm,
    padding: 12,
    marginBottom: 12,
  },
  contextLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textMuted,
    marginBottom: 4,
  },
  contextSnippet: {
    fontSize: 13,
    color: colors.textSecondary,
    marginBottom: 6,
  },
  commentQuote: {
    fontSize: 14,
    color: colors.textPrimary,
    fontWeight: '500',
  },
  replyInput: {
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.white,
    borderRadius: radii.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.textPrimary,
    marginBottom: 12,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  dismissBtn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.bgCard,
  },
  dismissBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  matchBtn: {
    flex: 1,
    backgroundColor: colors.accent,
    borderRadius: radii.pill,
    paddingVertical: 11,
    paddingHorizontal: 18,
    alignItems: 'center',
  },
  disabledBtn: {
    opacity: 0.55,
  },
  matchBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.white,
  },
});

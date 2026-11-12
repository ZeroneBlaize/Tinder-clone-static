import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { MatchNoteSheet, type NoteTarget } from '../components/MatchNoteSheet';
import { SwipeDeckCard } from '../components/SwipeDeckCard';
import { useAuth } from '../context/AuthContext';
import { mobileApi, resolveMediaUrl } from '../lib/apiClient';
import { colors, fonts, radii } from '../theme/tokens';
import type { DatingIntent, Profile } from '../types';

interface DiscoverScreenProps {
  onMatchCreated: () => void;
}

export function DiscoverScreen({ onMatchCreated }: DiscoverScreenProps) {
  const { user, updateLocalUser, refreshUser } = useAuth();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [ignoreDealbreakers, setIgnoreDealbreakers] = useState(false);
  const [viewMode, setViewMode] = useState<'story' | 'swipe'>('swipe');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [noteTarget, setNoteTarget] = useState<NoteTarget | null>(null);

  const [showFilters, setShowFilters] = useState(false);
  const [minAge, setMinAge] = useState(String(user?.dealbreakers.minAge ?? 21));
  const [maxAge, setMaxAge] = useState(String(user?.dealbreakers.maxAge ?? 38));
  const [sameCityOnly, setSameCityOnly] = useState(Boolean(user?.dealbreakers.sameCityOnly));
  const [preferredIntent, setPreferredIntent] = useState<DatingIntent | 'Any'>(
    user?.dealbreakers.preferredIntent ?? 'Any',
  );

  const loadFeed = useCallback(async (ignore: boolean) => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const data = await mobileApi.getDiscover(ignore);
      setProfiles(data.profiles);
      setIndex(0);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not load profiles.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFeed(ignoreDealbreakers);
  }, [ignoreDealbreakers, loadFeed]);

  const current = profiles[index] ?? null;

  async function handlePass() {
    if (!current || busy) return;
    setBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await mobileApi.sendInteraction({ toUserId: current.id, kind: 'pass' });
      setIndex((prev) => prev + 1);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to pass right now.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSendNote(comment: string) {
    if (!noteTarget) return;
    setBusy(true);
    setErrorMessage(null);
    try {
      const res = await mobileApi.sendInteraction({
        toUserId: noteTarget.toUserId,
        targetItemId: noteTarget.targetItemId,
        kind: noteTarget.kind,
        comment,
      });
      await refreshUser();
      setNoteTarget(null);
      setIndex((prev) => prev + 1);
      if (res.status === 'matched') {
        setStatusMessage(`Matched with ${res.partner?.displayName ?? 'this person'}. Open Matches to chat.`);
        onMatchCreated();
      } else {
        setStatusMessage(
          noteTarget.kind === 'rose'
            ? 'Rose delivered. It sits pinned at the top of their Likes queue.'
            : 'Like sent with your note.',
        );
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to send reply.');
    } finally {
      setBusy(false);
    }
  }

  async function handleReport(targetUser: Profile) {
    Alert.alert('Report member', `Report ${targetUser.displayName} for review?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Report',
        style: 'destructive',
        onPress: async () => {
          try {
            await mobileApi.reportMember({
              targetUserId: targetUser.id,
              reason: 'Inappropriate content or behavior',
            });
            setStatusMessage('Report logged and profile hidden from your feed.');
            setIndex((prev) => prev + 1);
          } catch (err) {
            setErrorMessage(err instanceof Error ? err.message : 'Could not submit report.');
          }
        },
      },
    ]);
  }

  async function handleSaveFilters() {
    setBusy(true);
    try {
      const nextMin = Math.max(18, Number(minAge) || 21);
      const nextMax = Math.max(nextMin, Number(maxAge) || 38);
      const { user: updated } = await mobileApi.updateMe({
        dealbreakers: {
          minAge: nextMin,
          maxAge: nextMax,
          sameCityOnly,
          preferredIntent,
        },
      });
      updateLocalUser(updated);
      setShowFilters(false);
      await loadFeed(ignoreDealbreakers);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not save preferences.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.pageTitle}>Today's suggestions</Text>
          <Text style={styles.pageLead}>
            {viewMode === 'swipe'
              ? 'Swipe cards left or right, or tap to add a note.'
              : 'Reply directly to a photo or prompt.'}
          </Text>
        </View>
        <Pressable style={styles.filterBtn} onPress={() => setShowFilters(true)}>
          <Ionicons name="options-outline" size={16} color={colors.textPrimary} />
          <Text style={styles.filterBtnText}>Preferences</Text>
        </Pressable>
      </View>

      <View style={styles.modeRow}>
        <View style={styles.modeSwitch}>
          <Pressable
            style={[styles.modeBtn, viewMode === 'swipe' && styles.modeBtnActive]}
            onPress={() => setViewMode('swipe')}
          >
            <Ionicons
              name="layers-outline"
              size={14}
              color={viewMode === 'swipe' ? colors.textPrimary : colors.textSecondary}
            />
            <Text style={[styles.modeBtnText, viewMode === 'swipe' && styles.modeBtnTextActive]}>
              Swipe deck
            </Text>
          </Pressable>
          <Pressable
            style={[styles.modeBtn, viewMode === 'story' && styles.modeBtnActive]}
            onPress={() => setViewMode('story')}
          >
            <Ionicons
              name="list-outline"
              size={14}
              color={viewMode === 'story' ? colors.textPrimary : colors.textSecondary}
            />
            <Text style={[styles.modeBtnText, viewMode === 'story' && styles.modeBtnTextActive]}>
              Story view
            </Text>
          </Pressable>
        </View>
        {profiles.length - index > 0 ? (
          <Text style={styles.queueCount}>{profiles.length - index} in queue</Text>
        ) : null}
      </View>

      {statusMessage ? (
        <View style={styles.successBanner}>
          <Text style={styles.successText}>{statusMessage}</Text>
        </View>
      ) : null}

      {errorMessage ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{errorMessage}</Text>
        </View>
      ) : null}

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      ) : !current ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>You have seen everyone matching these filters</Text>
          <Text style={styles.emptyLead}>
            Adjust your dealbreakers or turn off strict filtering to see more nearby members.
          </Text>
          <View style={styles.emptyActions}>
            <Pressable
              style={styles.accentBtn}
              onPress={() => setIgnoreDealbreakers((prev) => !prev)}
            >
              <Text style={styles.accentBtnText}>
                {ignoreDealbreakers ? 'Restore dealbreakers' : 'Browse outside filters'}
              </Text>
            </Pressable>
            <Pressable style={styles.outlineBtn} onPress={() => void loadFeed(ignoreDealbreakers)}>
              <Text style={styles.outlineBtnText}>Refresh feed</Text>
            </Pressable>
          </View>
        </View>
      ) : viewMode === 'swipe' ? (
        <SwipeDeckCard
          profiles={profiles.slice(index)}
          rosesRemaining={user?.rosesRemaining ?? 0}
          busy={busy}
          onPass={handlePass}
          onOpenNote={(profile, kind) => {
            const leadPrompt = profile.prompts[0];
            const leadPhoto = profile.photos[0];
            setNoteTarget({
              toUserId: profile.id,
              targetName: profile.displayName,
              targetItemId: leadPrompt?.id ?? leadPhoto?.id ?? 'profile',
              targetType: leadPrompt ? 'prompt' : 'photo',
              targetQuestion: leadPrompt?.question ?? 'Photo caption',
              targetSnippet: leadPrompt?.answer ?? leadPhoto?.caption ?? '',
              kind,
            });
          }}
        />
      ) : (
        <View style={styles.profileCard}>
          <View style={styles.profileBanner}>
            <View style={{ flex: 1 }}>
              <Text style={styles.profileName}>
                {current.displayName}, {current.age}
              </Text>
              <Text style={styles.metaText}>
                {current.neighborhood ? `${current.neighborhood}, ` : ''}
                {current.city} - {current.jobTitle}
              </Text>
            </View>
            <View style={styles.intentTag}>
              <Text style={styles.intentTagText}>{current.intent}</Text>
            </View>
          </View>

          {current.photos[0] ? (
            <View style={styles.nodeBorder}>
              <Image
                source={{ uri: resolveMediaUrl(current.photos[0].url) }}
                style={styles.heroPhoto}
                resizeMode="cover"
              />
              <View style={styles.nodeFooter}>
                <Text style={styles.captionText}>{current.photos[0].caption}</Text>
                <View style={styles.nodeActions}>
                  <Pressable
                    style={styles.iconPillRose}
                    onPress={() =>
                      setNoteTarget({
                        toUserId: current.id,
                        targetName: current.displayName,
                        targetItemId: current.photos[0].id,
                        targetType: 'photo',
                        targetQuestion: 'Photo caption',
                        targetSnippet: current.photos[0].caption,
                        kind: 'rose',
                      })
                    }
                  >
                    <Ionicons name="flame-outline" size={16} color={colors.roseGold} />
                    <Text style={styles.iconPillRoseText}>Rose</Text>
                  </Pressable>
                  <Pressable
                    style={styles.iconPillAccent}
                    onPress={() =>
                      setNoteTarget({
                        toUserId: current.id,
                        targetName: current.displayName,
                        targetItemId: current.photos[0].id,
                        targetType: 'photo',
                        targetQuestion: 'Photo caption',
                        targetSnippet: current.photos[0].caption,
                        kind: 'like',
                      })
                    }
                  >
                    <Ionicons name="heart-outline" size={16} color={colors.accent} />
                    <Text style={styles.iconPillAccentText}>Like</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          ) : null}

          {current.prompts.map((prompt) => (
            <View key={prompt.id} style={styles.promptBlock}>
              <Text style={styles.promptQuestion}>{prompt.question}</Text>
              <Text style={styles.promptAnswer}>{prompt.answer}</Text>
              <View style={styles.nodeActions}>
                <Pressable
                  style={styles.iconPillAccent}
                  onPress={() =>
                    setNoteTarget({
                      toUserId: current.id,
                      targetName: current.displayName,
                      targetItemId: prompt.id,
                      targetType: 'prompt',
                      targetQuestion: prompt.question,
                      targetSnippet: prompt.answer,
                      kind: 'like',
                    })
                  }
                >
                  <Ionicons name="chatbubble-outline" size={15} color={colors.accent} />
                  <Text style={styles.iconPillAccentText}>Reply to prompt</Text>
                </Pressable>
              </View>
            </View>
          ))}

          {current.photos.slice(1).map((photo) => (
            <View key={photo.id} style={styles.nodeBorder}>
              <Image
                source={{ uri: resolveMediaUrl(photo.url) }}
                style={styles.heroPhoto}
                resizeMode="cover"
              />
              <View style={styles.nodeFooter}>
                <Text style={styles.captionText}>{photo.caption}</Text>
              </View>
            </View>
          ))}

          <View style={styles.bottomBar}>
            <Pressable style={styles.passBtn} onPress={() => void handlePass()} disabled={busy}>
              <Ionicons name="close" size={18} color={colors.textPrimary} />
              <Text style={styles.passBtnText}>Pass</Text>
            </Pressable>
            <Pressable style={styles.reportBtn} onPress={() => void handleReport(current)}>
              <Ionicons name="flag-outline" size={15} color={colors.textMuted} />
              <Text style={styles.reportBtnText}>Report</Text>
            </Pressable>
          </View>
        </View>
      )}

      <MatchNoteSheet
        target={noteTarget}
        busy={busy}
        onClose={() => setNoteTarget(null)}
        onSend={handleSendNote}
      />

      <Modal visible={showFilters} transparent animationType="fade" onRequestClose={() => setShowFilters(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Dealbreakers</Text>
              <Pressable onPress={() => setShowFilters(false)}>
                <Ionicons name="close" size={20} color={colors.textPrimary} />
              </Pressable>
            </View>

            <View style={styles.row2}>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLabel}>Min age</Text>
                <TextInput
                  style={styles.fieldInput}
                  value={minAge}
                  onChangeText={setMinAge}
                  keyboardType="number-pad"
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLabel}>Max age</Text>
                <TextInput
                  style={styles.fieldInput}
                  value={maxAge}
                  onChangeText={setMaxAge}
                  keyboardType="number-pad"
                />
              </View>
            </View>

            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Same city only</Text>
              <Switch value={sameCityOnly} onValueChange={setSameCityOnly} />
            </View>

            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Temporarily ignore dealbreakers</Text>
              <Switch value={ignoreDealbreakers} onValueChange={setIgnoreDealbreakers} />
            </View>

            <Text style={styles.fieldLabel}>Preferred intent</Text>
            <View style={styles.intentChips}>
              {(['Any', 'Long-term relationship', 'Intentional dating', 'Figuring out dating goals'] as const).map(
                (item) => (
                  <Pressable
                    key={item}
                    style={[
                      styles.filterChip,
                      preferredIntent === item && styles.filterChipActive,
                    ]}
                    onPress={() => setPreferredIntent(item)}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        preferredIntent === item && styles.filterChipTextActive,
                      ]}
                    >
                      {item}
                    </Text>
                  </Pressable>
                ),
              )}
            </View>

            <Pressable style={styles.accentBtn} onPress={() => void handleSaveFilters()}>
              <Text style={styles.accentBtnText}>Save preferences</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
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
    gap: 12,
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
  filterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.bgCard,
  },
  filterBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  modeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  modeSwitch: {
    flexDirection: 'row',
    backgroundColor: colors.bgMuted,
    padding: 3,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 4,
  },
  modeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.pill,
  },
  modeBtnActive: {
    backgroundColor: colors.bgCard,
  },
  modeBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  modeBtnTextActive: {
    color: colors.textPrimary,
  },
  queueCount: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textMuted,
  },
  successBanner: {
    backgroundColor: colors.successBg,
    borderRadius: radii.sm,
    padding: 12,
    marginBottom: 12,
  },
  successText: {
    fontSize: 13,
    color: colors.success,
    fontWeight: '600',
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
    fontSize: 20,
    fontWeight: '600',
    color: colors.textPrimary,
    textAlign: 'center',
    marginBottom: 6,
  },
  emptyLead: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: 18,
    lineHeight: 20,
  },
  emptyActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'center',
  },
  profileCard: {
    backgroundColor: colors.bgCard,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  profileBanner: {
    padding: 16,
    borderBottomWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  profileName: {
    fontFamily: fonts.serif,
    fontSize: 22,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 3,
  },
  metaText: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  intentTag: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.bgMuted,
  },
  intentTagText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  nodeBorder: {
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  heroPhoto: {
    width: '100%',
    height: 360,
    backgroundColor: colors.bgMuted,
  },
  nodeFooter: {
    padding: 14,
    gap: 10,
  },
  captionText: {
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 20,
  },
  nodeActions: {
    flexDirection: 'row',
    gap: 10,
  },
  iconPillAccent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: radii.pill,
    backgroundColor: colors.bgAccentTint,
    borderWidth: 1,
    borderColor: 'rgba(142, 59, 88, 0.25)',
  },
  iconPillAccentText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.accent,
  },
  iconPillRose: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: radii.pill,
    backgroundColor: colors.roseTint,
    borderWidth: 1,
    borderColor: 'rgba(178, 82, 41, 0.25)',
  },
  iconPillRoseText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.roseGold,
  },
  promptBlock: {
    padding: 18,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  promptQuestion: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textMuted,
    marginBottom: 6,
  },
  promptAnswer: {
    fontFamily: fonts.serif,
    fontSize: 20,
    lineHeight: 28,
    color: colors.textPrimary,
    marginBottom: 14,
  },
  bottomBar: {
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.bgCanvas,
  },
  passBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.bgCard,
  },
  passBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  reportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  reportBtnText: {
    fontSize: 13,
    color: colors.textMuted,
    fontWeight: '500',
  },
  accentBtn: {
    backgroundColor: colors.accent,
    borderRadius: radii.pill,
    paddingHorizontal: 18,
    paddingVertical: 11,
    alignItems: 'center',
  },
  accentBtnText: {
    color: colors.white,
    fontSize: 14,
    fontWeight: '600',
  },
  outlineBtn: {
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.bgCard,
    borderRadius: radii.pill,
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  outlineBtnText: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(23, 20, 18, 0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  modalSheet: {
    backgroundColor: colors.bgCard,
    borderRadius: radii.lg,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.border,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  modalTitle: {
    fontFamily: fonts.serif,
    fontSize: 20,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  row2: {
    flexDirection: 'row',
    gap: 12,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: 6,
  },
  fieldInput: {
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.sm,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 15,
    color: colors.textPrimary,
    marginBottom: 12,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    marginBottom: 6,
  },
  switchLabel: {
    fontSize: 14,
    color: colors.textPrimary,
    flex: 1,
    paddingRight: 10,
  },
  intentChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.bgCanvas,
  },
  filterChipActive: {
    backgroundColor: colors.textPrimary,
    borderColor: colors.textPrimary,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  filterChipTextActive: {
    color: colors.white,
  },
});

import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import { formatShortTime, mobileApi, resolveMediaUrl } from '../lib/apiClient';
import { colors, fonts, radii } from '../theme/tokens';
import type { MatchRecord, MatchSummary, MessageRecord, Profile } from '../types';

interface MatchesScreenProps {
  initialMatchId: string | null;
  onCountsChange: (count: number) => void;
}

export function MatchesScreen({ initialMatchId, onCountsChange }: MatchesScreenProps) {
  const { user } = useAuth();
  const [matches, setMatches] = useState<MatchSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(initialMatchId);
  const [activeMatch, setActiveMatch] = useState<MatchRecord | null>(null);
  const [activePartner, setActivePartner] = useState<Profile | null>(null);
  const [messages, setMessages] = useState<MessageRecord[]>([]);
  const [draft, setDraft] = useState('');
  const [loadingList, setLoadingList] = useState(true);
  const [loadingChat, setLoadingChat] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [showWeMet, setShowWeMet] = useState(false);
  const [metInPerson, setMetInPerson] = useState(true);
  const [wouldSeeAgain, setWouldSeeAgain] = useState(true);
  const [feedbackNote, setFeedbackNote] = useState('');
  const [weMetSaved, setWeMetSaved] = useState<string | null>(null);

  const loadMatches = useCallback(async () => {
    setLoadingList(true);
    setError(null);
    try {
      const data = await mobileApi.getMatches();
      setMatches(data.matches);
      onCountsChange(data.matches.length);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load matches.');
    } finally {
      setLoadingList(false);
    }
  }, [onCountsChange]);

  useEffect(() => {
    void loadMatches();
  }, [loadMatches]);

  useEffect(() => {
    if (initialMatchId) {
      setSelectedId(initialMatchId);
    }
  }, [initialMatchId]);

  const loadConversation = useCallback(async (matchId: string) => {
    setLoadingChat(true);
    setError(null);
    setWeMetSaved(null);
    try {
      const data = await mobileApi.getMessages(matchId);
      setActiveMatch(data.match);
      setActivePartner(data.partner);
      setMessages(data.messages);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to open chat.');
    } finally {
      setLoadingChat(false);
    }
  }, []);

  useEffect(() => {
    if (selectedId) {
      void loadConversation(selectedId);
    } else {
      setActiveMatch(null);
      setActivePartner(null);
      setMessages([]);
    }
  }, [loadConversation, selectedId]);

  async function handleSend() {
    if (!selectedId || !draft.trim() || sending) return;
    setSending(true);
    setError(null);
    try {
      const { message } = await mobileApi.sendMessage(selectedId, draft.trim());
      setMessages((prev) => [...prev, message]);
      setDraft('');
      await loadMatches();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Message could not be sent.');
    } finally {
      setSending(false);
    }
  }

  async function handleWeMetSubmit() {
    if (!selectedId) return;
    try {
      await mobileApi.submitWeMet(selectedId, {
        metInPerson,
        wouldSeeAgain,
        feedbackNote: feedbackNote.trim() || undefined,
      });
      setShowWeMet(false);
      setWeMetSaved('Check-in recorded privately.');
      setFeedbackNote('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save check-in.');
    }
  }

  if (selectedId && activePartner && activeMatch) {
    return (
      <KeyboardAvoidingView
        style={styles.chatRoot}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={90}
      >
        <View style={styles.chatHeader}>
          <Pressable style={styles.backBtn} onPress={() => setSelectedId(null)}>
            <Ionicons name="chevron-back" size={20} color={colors.textPrimary} />
            <Text style={styles.backBtnText}>Matches</Text>
          </Pressable>
          <View style={styles.partnerInfo}>
            <Text style={styles.partnerName}>
              {activePartner.displayName}, {activePartner.age}
            </Text>
            <Text style={styles.partnerMeta}>{activePartner.city}</Text>
          </View>
          <Pressable style={styles.weMetBtn} onPress={() => setShowWeMet(true)}>
            <Ionicons name="calendar-outline" size={14} color={colors.textPrimary} />
            <Text style={styles.weMetBtnText}>We met</Text>
          </Pressable>
        </View>

        <View style={styles.originStrip}>
          <Text style={styles.originText}>
            Started on {activeMatch.originTargetType === 'prompt' ? activeMatch.originQuestion : 'photo'}
            {activeMatch.originSnippet ? `: "${activeMatch.originSnippet}"` : ''}
          </Text>
        </View>

        {weMetSaved ? (
          <View style={styles.successBanner}>
            <Text style={styles.successText}>{weMetSaved}</Text>
          </View>
        ) : null}

        {error ? (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        {loadingChat ? (
          <View style={styles.centerBox}>
            <ActivityIndicator color={colors.accent} />
          </View>
        ) : (
          <FlatList
            data={messages}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.messagesList}
            renderItem={({ item }) => {
              const mine = item.senderId === user?.id;
              return (
                <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleTheirs]}>
                  <Text style={[styles.bubbleText, mine && styles.bubbleTextMine]}>
                    {item.text}
                  </Text>
                  <Text style={[styles.bubbleTime, mine && styles.bubbleTimeMine]}>
                    {formatShortTime(item.createdAt)}
                  </Text>
                </View>
              );
            }}
          />
        )}

        <View style={styles.composer}>
          <TextInput
            style={styles.composerInput}
            value={draft}
            onChangeText={setDraft}
            placeholder={`Write to ${activePartner.displayName}...`}
            placeholderTextColor={colors.textMuted}
            returnKeyType="send"
            onSubmitEditing={() => void handleSend()}
          />
          <Pressable
            style={[styles.sendBtn, (!draft.trim() || sending) && styles.disabledBtn]}
            onPress={() => void handleSend()}
            disabled={!draft.trim() || sending}
          >
            <Ionicons name="send" size={16} color={colors.white} />
          </Pressable>
        </View>

        <Modal visible={showWeMet} transparent animationType="fade" onRequestClose={() => setShowWeMet(false)}>
          <View style={styles.modalBackdrop}>
            <View style={styles.modalSheet}>
              <Text style={styles.modalTitle}>We met check-in</Text>
              <Text style={styles.modalSubtitle}>
                Shared privately to keep your suggestions grounded.
              </Text>

              <View style={styles.switchRow}>
                <Text style={styles.switchLabel}>Did you two meet in person?</Text>
                <Switch value={metInPerson} onValueChange={setMetInPerson} />
              </View>

              <View style={styles.switchRow}>
                <Text style={styles.switchLabel}>Would you go out again?</Text>
                <Switch value={wouldSeeAgain} onValueChange={setWouldSeeAgain} />
              </View>

              <TextInput
                style={styles.feedbackInput}
                value={feedbackNote}
                onChangeText={setFeedbackNote}
                placeholder="Optional quick reflection..."
                placeholderTextColor={colors.textMuted}
                multiline
              />

              <View style={styles.modalActions}>
                <Pressable style={styles.cancelBtn} onPress={() => setShowWeMet(false)}>
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </Pressable>
                <Pressable style={styles.saveBtn} onPress={() => void handleWeMetSubmit()}>
                  <Text style={styles.saveBtnText}>Save check-in</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      </KeyboardAvoidingView>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.header}>
        <Text style={styles.pageTitle}>Matches & chat</Text>
        <Text style={styles.pageLead}>Pick up the conversation where the note left off.</Text>
      </View>

      {error ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {loadingList ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      ) : matches.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>No matches yet</Text>
          <Text style={styles.emptyLead}>
            Send a note from Discover or reply to someone in Likes you.
          </Text>
        </View>
      ) : (
        matches.map(({ match, partner, lastMessage, yourTurn }) => {
          const avatarUrl = resolveMediaUrl(partner.photos[0]?.url);
          return (
            <Pressable
              key={match.id}
              style={styles.matchRow}
              onPress={() => setSelectedId(match.id)}
            >
              {avatarUrl ? (
                <Image source={{ uri: avatarUrl }} style={styles.matchAvatar} />
              ) : null}
              <View style={{ flex: 1 }}>
                <View style={styles.matchTopLine}>
                  <Text style={styles.matchName}>
                    {partner.displayName}, {partner.age}
                  </Text>
                  {yourTurn ? (
                    <View style={styles.turnBadge}>
                      <Text style={styles.turnBadgeText}>Your turn</Text>
                    </View>
                  ) : null}
                </View>
                <Text style={styles.lastMsgText} numberOfLines={1}>
                  {lastMessage?.text ?? match.originComment ?? 'Matched just now'}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Pressable>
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
  centerBox: {
    paddingVertical: 50,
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
  matchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.bgCard,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 10,
  },
  matchAvatar: {
    width: 52,
    height: 52,
    borderRadius: radii.pill,
    backgroundColor: colors.bgMuted,
  },
  matchTopLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 3,
  },
  matchName: {
    fontFamily: fonts.serif,
    fontSize: 17,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  turnBadge: {
    backgroundColor: colors.textPrimary,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radii.pill,
  },
  turnBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.white,
  },
  lastMsgText: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  chatRoot: {
    flex: 1,
    backgroundColor: colors.bgCanvas,
    maxWidth: 720,
    width: '100%',
    alignSelf: 'center',
  },
  chatHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: colors.bgCard,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  backBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  partnerInfo: {
    alignItems: 'center',
  },
  partnerName: {
    fontFamily: fonts.serif,
    fontSize: 17,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  partnerMeta: {
    fontSize: 12,
    color: colors.textMuted,
  },
  weMetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.bgCanvas,
  },
  weMetBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  originStrip: {
    backgroundColor: colors.bgMuted,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  originText: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  messagesList: {
    padding: 16,
    gap: 10,
  },
  bubble: {
    maxWidth: '78%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
  },
  bubbleMine: {
    alignSelf: 'flex-end',
    backgroundColor: colors.textPrimary,
    borderBottomRightRadius: 4,
  },
  bubbleTheirs: {
    alignSelf: 'flex-start',
    backgroundColor: colors.bgCard,
    borderWidth: 1,
    borderColor: colors.border,
    borderBottomLeftRadius: 4,
  },
  bubbleText: {
    fontSize: 15,
    color: colors.textPrimary,
    lineHeight: 20,
  },
  bubbleTextMine: {
    color: colors.white,
  },
  bubbleTime: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 4,
  },
  bubbleTimeMine: {
    color: 'rgba(255, 255, 255, 0.72)',
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    backgroundColor: colors.bgCard,
    borderTopWidth: 1,
    borderColor: colors.border,
  },
  composerInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.white,
    borderRadius: radii.pill,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 15,
    color: colors.textPrimary,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledBtn: {
    opacity: 0.45,
  },
  successBanner: {
    backgroundColor: colors.successBg,
    padding: 10,
    marginHorizontal: 14,
    marginTop: 10,
    borderRadius: radii.sm,
  },
  successText: {
    fontSize: 13,
    color: colors.success,
    fontWeight: '600',
  },
  errorBanner: {
    backgroundColor: colors.dangerBg,
    padding: 10,
    marginHorizontal: 14,
    marginTop: 10,
    borderRadius: radii.sm,
  },
  errorText: {
    fontSize: 13,
    color: colors.danger,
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
  modalTitle: {
    fontFamily: fonts.serif,
    fontSize: 20,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  modalSubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    marginBottom: 14,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  switchLabel: {
    fontSize: 14,
    color: colors.textPrimary,
    flex: 1,
    paddingRight: 8,
  },
  feedbackInput: {
    minHeight: 72,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.sm,
    padding: 10,
    marginTop: 8,
    marginBottom: 16,
    fontSize: 14,
    color: colors.textPrimary,
    textAlignVertical: 'top',
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  cancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  saveBtn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
  },
  saveBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.white,
  },
});

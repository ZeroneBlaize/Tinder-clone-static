import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import { mobileApi, resolveMediaUrl } from '../lib/apiClient';
import { colors, fonts, radii } from '../theme/tokens';
import type { DatingIntent, PromptItem, WlahPromptAudit } from '../types';

export function ProfileScreen() {
  const { user, updateLocalUser, signOut } = useAuth();
  const [promptBank, setPromptBank] = useState<string[]>([]);
  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [city, setCity] = useState(user?.city ?? '');
  const [neighborhood, setNeighborhood] = useState(user?.neighborhood ?? '');
  const [jobTitle, setJobTitle] = useState(user?.jobTitle ?? '');
  const [intent, setIntent] = useState<DatingIntent>(user?.intent ?? 'Long-term relationship');
  const [prompts, setPrompts] = useState<PromptItem[]>(user?.prompts ?? []);
  const [audits, setAudits] = useState<Record<string, WlahPromptAudit>>({});
  const [pickerIndex, setPickerIndex] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void mobileApi
      .getPromptBank()
      .then((res) => setPromptBank(res.prompts))
      .catch(() => {});
  }, []);

  if (!user) return null;

  async function handleSave() {
    setSaving(true);
    setStatusMessage(null);
    setError(null);
    try {
      const { user: updated } = await mobileApi.updateMe({
        displayName: displayName.trim(),
        city: city.trim(),
        neighborhood: neighborhood.trim(),
        jobTitle: jobTitle.trim(),
        intent,
        prompts,
      });
      updateLocalUser(updated);
      setStatusMessage('Profile changes saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  }

  async function handleAuditPrompt(item: PromptItem) {
    try {
      const result = await mobileApi.coachPrompt(item.question, item.answer);
      setAudits((prev) => ({ ...prev, [item.id]: result }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Prompt check failed.');
    }
  }

  function updatePrompt(index: number, patch: Partial<PromptItem>) {
    setPrompts((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item)),
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.pageTitle}>Your profile</Text>
          <Text style={styles.pageLead}>Signed in as @{user.handle}</Text>
        </View>
        <Pressable style={styles.signOutBtn} onPress={() => void signOut()}>
          <Ionicons name="log-out-outline" size={16} color={colors.textPrimary} />
          <Text style={styles.signOutText}>Sign out</Text>
        </Pressable>
      </View>

      {statusMessage ? (
        <View style={styles.successBanner}>
          <Text style={styles.successText}>{statusMessage}</Text>
        </View>
      ) : null}

      {error ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Photos</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.photosRow}>
          {user.photos.map((photo) => (
            <View key={photo.id} style={styles.photoCard}>
              <Image
                source={{ uri: resolveMediaUrl(photo.url) }}
                style={styles.photoThumb}
                resizeMode="cover"
              />
              <Text style={styles.photoCaption} numberOfLines={2}>
                {photo.caption || 'Profile photo'}
              </Text>
            </View>
          ))}
        </ScrollView>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Basics</Text>
        <Text style={styles.label}>First name</Text>
        <TextInput style={styles.input} value={displayName} onChangeText={setDisplayName} />

        <View style={styles.row2}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>City</Text>
            <TextInput style={styles.input} value={city} onChangeText={setCity} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Neighborhood</Text>
            <TextInput style={styles.input} value={neighborhood} onChangeText={setNeighborhood} />
          </View>
        </View>

        <Text style={styles.label}>Work</Text>
        <TextInput style={styles.input} value={jobTitle} onChangeText={setJobTitle} />

        <Text style={styles.label}>Dating intent</Text>
        <View style={styles.intentChips}>
          {(
            [
              'Long-term relationship',
              'Intentional dating',
              'Figuring out dating goals',
            ] as const
          ).map((item) => (
            <Pressable
              key={item}
              style={[styles.intentPill, intent === item && styles.intentPillActive]}
              onPress={() => setIntent(item)}
            >
              <Text style={[styles.intentText, intent === item && styles.intentTextActive]}>
                {item}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Prompts & tone check</Text>
        {prompts.map((item, idx) => {
          const audit = audits[item.id];
          return (
            <View key={item.id} style={styles.promptEditorBox}>
              <Pressable
                style={styles.questionSelector}
                onPress={() => setPickerIndex(idx)}
              >
                <Text style={styles.questionSelectorText} numberOfLines={2}>
                  {item.question}
                </Text>
                <Ionicons name="chevron-down" size={16} color={colors.textSecondary} />
              </Pressable>

              <TextInput
                style={styles.promptTextarea}
                value={item.answer}
                onChangeText={(value) => updatePrompt(idx, { answer: value })}
                multiline
                maxLength={280}
                textAlignVertical="top"
              />

              <Pressable style={styles.coachBtn} onPress={() => void handleAuditPrompt(item)}>
                <Ionicons name="sparkles-outline" size={15} color={colors.accent} />
                <Text style={styles.coachBtnText}>Check natural tone</Text>
              </Pressable>

              {audit ? (
                <View style={styles.auditBox}>
                  <Text style={styles.auditTitle}>
                    Clarity score: {audit.score}/100 ({audit.verdict})
                  </Text>
                  {audit.suggestions.map((tip) => (
                    <Text key={tip} style={styles.auditTip}>
                      - {tip}
                    </Text>
                  ))}
                  {audit.exampleRewrite ? (
                    <Text style={styles.auditExample}>
                      Suggestion: "{audit.exampleRewrite}"
                    </Text>
                  ) : null}
                </View>
              ) : null}
            </View>
          );
        })}

        <Pressable
          style={[styles.primaryBtn, saving && styles.disabledBtn]}
          onPress={() => void handleSave()}
          disabled={saving}
        >
          <Text style={styles.primaryBtnText}>{saving ? 'Saving...' : 'Save profile'}</Text>
        </Pressable>
      </View>

      <Modal
        visible={pickerIndex !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setPickerIndex(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Choose a prompt</Text>
              <Pressable onPress={() => setPickerIndex(null)}>
                <Ionicons name="close" size={20} color={colors.textPrimary} />
              </Pressable>
            </View>
            <ScrollView style={{ maxHeight: 360 }}>
              {promptBank.map((q) => (
                <Pressable
                  key={q}
                  style={styles.bankOption}
                  onPress={() => {
                    if (pickerIndex !== null) {
                      updatePrompt(pickerIndex, { question: q });
                    }
                    setPickerIndex(null);
                  }}
                >
                  <Text style={styles.bankOptionText}>{q}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    paddingBottom: 32,
    maxWidth: 640,
    width: '100%',
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  signOutBtn: {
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
  signOutText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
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
  card: {
    backgroundColor: colors.bgCard,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    marginBottom: 16,
  },
  sectionTitle: {
    fontFamily: fonts.serif,
    fontSize: 19,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 12,
  },
  photosRow: {
    marginBottom: 4,
  },
  photoCard: {
    width: 140,
    marginRight: 10,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    backgroundColor: colors.bgCanvas,
  },
  photoThumb: {
    width: 140,
    height: 150,
    backgroundColor: colors.bgMuted,
  },
  photoCaption: {
    fontSize: 12,
    color: colors.textSecondary,
    padding: 8,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: 5,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.sm,
    backgroundColor: colors.white,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: colors.textPrimary,
    marginBottom: 12,
  },
  row2: {
    flexDirection: 'row',
    gap: 10,
  },
  intentChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  intentPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.bgCanvas,
  },
  intentPillActive: {
    backgroundColor: colors.textPrimary,
    borderColor: colors.textPrimary,
  },
  intentText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  intentTextActive: {
    color: colors.white,
  },
  promptEditorBox: {
    borderBottomWidth: 1,
    borderColor: colors.border,
    paddingBottom: 14,
    marginBottom: 14,
  },
  questionSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: colors.bgMuted,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radii.sm,
    marginBottom: 8,
  },
  questionSelectorText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
    flex: 1,
  },
  promptTextarea: {
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.sm,
    backgroundColor: colors.white,
    padding: 12,
    minHeight: 78,
    fontSize: 15,
    color: colors.textPrimary,
    marginBottom: 10,
  },
  coachBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.bgAccentTint,
  },
  coachBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.accent,
  },
  auditBox: {
    marginTop: 10,
    backgroundColor: colors.bgCanvas,
    borderRadius: radii.sm,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  auditTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  auditTip: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  auditExample: {
    fontSize: 12,
    color: colors.accent,
    marginTop: 6,
    fontWeight: '600',
  },
  primaryBtn: {
    backgroundColor: colors.accent,
    borderRadius: radii.pill,
    paddingVertical: 13,
    alignItems: 'center',
  },
  disabledBtn: {
    opacity: 0.55,
  },
  primaryBtnText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: '600',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(23, 20, 18, 0.5)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: colors.bgCard,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    padding: 20,
    paddingBottom: 28,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  modalTitle: {
    fontFamily: fonts.serif,
    fontSize: 20,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  bankOption: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  bankOptionText: {
    fontSize: 14,
    color: colors.textPrimary,
  },
});

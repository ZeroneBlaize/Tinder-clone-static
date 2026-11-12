import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { colors, fonts, radii } from '../theme/tokens';

export interface NoteTarget {
  toUserId: string;
  targetName: string;
  targetItemId: string;
  targetType: 'photo' | 'prompt';
  targetQuestion: string;
  targetSnippet: string;
  kind: 'like' | 'rose';
}

interface MatchNoteSheetProps {
  target: NoteTarget | null;
  busy: boolean;
  onClose: () => void;
  onSend: (comment: string) => Promise<void>;
}

const OPENER_SUGGESTIONS = [
  'Which place has the best version of this in town?',
  'This genuinely made me smile. What is the story behind it?',
  'I would trade a Saturday coffee walk for this answer.',
];

export function MatchNoteSheet({ target, busy, onClose, onSend }: MatchNoteSheetProps) {
  const [comment, setComment] = useState('');

  useEffect(() => {
    setComment('');
  }, [target]);

  if (!target) return null;

  const isRose = target.kind === 'rose';

  return (
    <Modal visible animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <Ionicons
                name={isRose ? 'flame' : 'heart'}
                size={18}
                color={isRose ? colors.roseGold : colors.accent}
              />
              <Text style={styles.title}>
                {isRose ? `Send a Rose to ${target.targetName}` : `Reply to ${target.targetName}`}
              </Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn} accessibilityLabel="Close">
              <Ionicons name="close" size={20} color={colors.textPrimary} />
            </Pressable>
          </View>

          <View style={styles.snippetBox}>
            <Text style={styles.snippetLabel}>
              {target.targetType === 'prompt' ? target.targetQuestion : 'Photo caption'}
            </Text>
            <Text style={styles.snippetText} numberOfLines={3}>
              {target.targetSnippet}
            </Text>
          </View>

          <Text style={styles.helperLabel}>Start with something concrete</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsRow}>
            {OPENER_SUGGESTIONS.map((line) => (
              <Pressable
                key={line}
                style={styles.chip}
                onPress={() => setComment(line)}
                accessibilityRole="button"
              >
                <Text style={styles.chipText}>{line}</Text>
              </Pressable>
            ))}
          </ScrollView>

          <TextInput
            style={styles.input}
            value={comment}
            onChangeText={setComment}
            placeholder="Write a specific note about what stood out..."
            placeholderTextColor={colors.textMuted}
            multiline
            maxLength={280}
            textAlignVertical="top"
          />

          <View style={styles.footer}>
            <Text style={styles.charCount}>{comment.trim().length}/280</Text>
            <Pressable
              style={[
                styles.sendBtn,
                isRose ? styles.sendBtnRose : styles.sendBtnAccent,
                busy && styles.disabledBtn,
              ]}
              onPress={() => void onSend(comment.trim())}
              disabled={busy}
            >
              <Text style={styles.sendBtnText}>
                {busy ? 'Sending...' : isRose ? 'Send Rose & note' : 'Send Like & note'}
              </Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(23, 20, 18, 0.54)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.bgCard,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    padding: 20,
    paddingBottom: 28,
    borderTopWidth: 1,
    borderColor: colors.border,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  title: {
    fontFamily: fonts.serif,
    fontSize: 19,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: radii.pill,
    backgroundColor: colors.bgMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  snippetBox: {
    backgroundColor: colors.bgMuted,
    borderRadius: radii.sm,
    padding: 12,
    marginBottom: 14,
  },
  snippetLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textMuted,
    marginBottom: 4,
  },
  snippetText: {
    fontSize: 14,
    color: colors.textPrimary,
    lineHeight: 20,
  },
  helperLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: 8,
  },
  chipsRow: {
    marginBottom: 12,
  },
  chip: {
    backgroundColor: colors.bgCanvas,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.pill,
    paddingVertical: 7,
    paddingHorizontal: 12,
    marginRight: 8,
  },
  chipText: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  input: {
    minHeight: 88,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.white,
    padding: 12,
    fontSize: 15,
    color: colors.textPrimary,
    marginBottom: 14,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  charCount: {
    fontSize: 12,
    color: colors.textMuted,
  },
  sendBtn: {
    borderRadius: radii.pill,
    paddingVertical: 12,
    paddingHorizontal: 20,
  },
  sendBtnAccent: {
    backgroundColor: colors.accent,
  },
  sendBtnRose: {
    backgroundColor: colors.roseGold,
  },
  disabledBtn: {
    opacity: 0.55,
  },
  sendBtnText: {
    color: colors.white,
    fontSize: 14,
    fontWeight: '600',
  },
});

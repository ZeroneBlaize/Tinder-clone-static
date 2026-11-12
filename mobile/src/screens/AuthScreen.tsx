import { Ionicons } from '@expo/vector-icons';
import { VideoView, useVideoPlayer } from 'expo-video';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { getApiBaseUrl, resolveMediaUrl, setApiBaseUrlOverride } from '../lib/apiClient';
import { colors, fonts, radii } from '../theme/tokens';
import type { DatingIntent } from '../types';

export function AuthScreen() {
  const insets = useSafeAreaInsets();
  const { signIn, register, error, clearError } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [busy, setBusy] = useState(false);

  const [identifier, setIdentifier] = useState('neha_kapoor');
  const [password, setPassword] = useState('KindredDemo!2026');

  const [regHandle, setRegHandle] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regName, setRegName] = useState('');
  const [regAge, setRegAge] = useState('27');
  const [regCity, setRegCity] = useState('Bengaluru');
  const [regNeighborhood, setRegNeighborhood] = useState('Indiranagar');
  const [regJob, setRegJob] = useState('Product Designer');
  const [regIntent, setRegIntent] = useState<DatingIntent>('Long-term relationship');

  const [showApiConfig, setShowApiConfig] = useState(false);
  const [apiInput, setApiInput] = useState(getApiBaseUrl());
  const [apiSavedMessage, setApiSavedMessage] = useState('');
  const [playing, setPlaying] = useState(true);

  const launchVideoUrl = resolveMediaUrl('/media/kindred-launch.mp4');
  const player = useVideoPlayer(launchVideoUrl, (instance) => {
    instance.loop = true;
    instance.muted = true;
    instance.play();
  });

  function togglePlayback() {
    if (playing) {
      player.pause();
      setPlaying(false);
    } else {
      player.play();
      setPlaying(true);
    }
  }

  async function handleDemo(handle: string) {
    clearError();
    setBusy(true);
    try {
      await signIn(handle, 'KindredDemo!2026');
    } catch {
      // AuthContext stores error
    } finally {
      setBusy(false);
    }
  }

  async function handleLogin() {
    clearError();
    setBusy(true);
    try {
      await signIn(identifier.trim(), password);
    } catch {
      // handled
    } finally {
      setBusy(false);
    }
  }

  async function handleRegister() {
    clearError();
    setBusy(true);
    try {
      await register({
        handle: regHandle.trim(),
        email: regEmail.trim(),
        password: regPassword,
        displayName: regName.trim(),
        age: Number(regAge) || 27,
        city: regCity.trim(),
        neighborhood: regNeighborhood.trim(),
        jobTitle: regJob.trim(),
        intent: regIntent,
      });
    } catch {
      // handled
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveApi() {
    const nextUrl = await setApiBaseUrlOverride(apiInput);
    setApiInput(nextUrl);
    setApiSavedMessage(`Connected to ${nextUrl}`);
  }

  const intents: DatingIntent[] = [
    'Long-term relationship',
    'Intentional dating',
    'Figuring out dating goals',
  ];

  return (
    <KeyboardAvoidingView
      style={[styles.root, { paddingTop: Math.max(insets.top, 12) }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom + 24, 32) },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <View style={styles.brandRow}>
            <View style={styles.brandDot} />
            <Text style={styles.brandWord}>Kindred</Text>
          </View>
          <Pressable
            style={styles.apiPill}
            onPress={() => {
              setShowApiConfig((prev) => !prev);
              setApiSavedMessage('');
            }}
          >
            <Ionicons name="server-outline" size={14} color={colors.textSecondary} />
            <Text style={styles.apiPillText}>API URL</Text>
          </Pressable>
        </View>

        {showApiConfig ? (
          <View style={styles.apiBox}>
            <Text style={styles.apiHint}>
              Point physical devices to your local machine IP (for example http://192.168.1.25:4000)
            </Text>
            <View style={styles.apiRow}>
              <TextInput
                style={[styles.input, { flex: 1, marginBottom: 0 }]}
                value={apiInput}
                onChangeText={setApiInput}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <Pressable style={styles.smallDarkBtn} onPress={() => void handleSaveApi()}>
                <Text style={styles.smallDarkBtnText}>Save</Text>
              </Pressable>
            </View>
            {apiSavedMessage ? <Text style={styles.savedNote}>{apiSavedMessage}</Text> : null}
          </View>
        ) : null}

        <View style={styles.motionCard}>
          <View style={styles.videoFrame}>
            <VideoView
              style={styles.video}
              player={player}
              contentFit="cover"
              nativeControls={false}
            />
          </View>
          <View style={styles.motionFooter}>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroTitle}>Built for a date, not a scroll.</Text>
              <Text style={styles.heroLead}>
                Every reply opens with a specific note on a photo or prompt instead of a blank
                swipe.
              </Text>
            </View>
            <Pressable style={styles.playBtn} onPress={togglePlayback}>
              <Ionicons name={playing ? 'pause' : 'play'} size={16} color={colors.textPrimary} />
            </Pressable>
          </View>
        </View>

        <View style={styles.authCard}>
          <View style={styles.tabSwitch}>
            <Pressable
              style={[styles.tabBtn, mode === 'login' && styles.tabBtnActive]}
              onPress={() => {
                clearError();
                setMode('login');
              }}
            >
              <Text style={[styles.tabBtnText, mode === 'login' && styles.tabBtnTextActive]}>
                Sign in
              </Text>
            </Pressable>
            <Pressable
              style={[styles.tabBtn, mode === 'register' && styles.tabBtnActive]}
              onPress={() => {
                clearError();
                setMode('register');
              }}
            >
              <Text style={[styles.tabBtnText, mode === 'register' && styles.tabBtnTextActive]}>
                Create account
              </Text>
            </Pressable>
          </View>

          {error ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          {mode === 'login' ? (
            <View>
              <Text style={styles.label}>Handle or email</Text>
              <TextInput
                style={styles.input}
                value={identifier}
                onChangeText={setIdentifier}
                autoCapitalize="none"
                autoCorrect={false}
                placeholder="neha_kapoor"
                placeholderTextColor={colors.textMuted}
              />

              <Text style={styles.label}>Password</Text>
              <TextInput
                style={styles.input}
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                placeholder="Your password"
                placeholderTextColor={colors.textMuted}
              />

              <Pressable
                style={[styles.primaryBtn, busy && styles.disabledBtn]}
                onPress={() => void handleLogin()}
                disabled={busy}
              >
                <Text style={styles.primaryBtnText}>{busy ? 'Signing in...' : 'Sign in'}</Text>
              </Pressable>

              <View style={styles.demoSection}>
                <Text style={styles.demoHeading}>Quick walkthrough accounts</Text>
                <View style={styles.demoRow}>
                  <Pressable
                    style={styles.secondaryBtn}
                    onPress={() => void handleDemo('neha_kapoor')}
                    disabled={busy}
                  >
                    <Text style={styles.secondaryBtnText}>Demo as Neha</Text>
                  </Pressable>
                  <Pressable
                    style={styles.secondaryBtn}
                    onPress={() => void handleDemo('samir_patel')}
                    disabled={busy}
                  >
                    <Text style={styles.secondaryBtnText}>Demo as Samir</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          ) : (
            <View>
              <Text style={styles.label}>First name</Text>
              <TextInput
                style={styles.input}
                value={regName}
                onChangeText={setRegName}
                placeholder="Aarav"
                placeholderTextColor={colors.textMuted}
              />

              <View style={styles.row2}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Handle</Text>
                  <TextInput
                    style={styles.input}
                    value={regHandle}
                    onChangeText={setRegHandle}
                    autoCapitalize="none"
                    placeholder="aarav_m"
                    placeholderTextColor={colors.textMuted}
                  />
                </View>
                <View style={{ width: 88 }}>
                  <Text style={styles.label}>Age</Text>
                  <TextInput
                    style={styles.input}
                    value={regAge}
                    onChangeText={setRegAge}
                    keyboardType="number-pad"
                  />
                </View>
              </View>

              <Text style={styles.label}>Email</Text>
              <TextInput
                style={styles.input}
                value={regEmail}
                onChangeText={setRegEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                placeholder="aarav@example.com"
                placeholderTextColor={colors.textMuted}
              />

              <Text style={styles.label}>Password (at least 8 characters)</Text>
              <TextInput
                style={styles.input}
                value={regPassword}
                onChangeText={setRegPassword}
                secureTextEntry
                placeholder="Choose a password"
                placeholderTextColor={colors.textMuted}
              />

              <View style={styles.row2}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>City</Text>
                  <TextInput style={styles.input} value={regCity} onChangeText={setRegCity} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Neighborhood</Text>
                  <TextInput
                    style={styles.input}
                    value={regNeighborhood}
                    onChangeText={setRegNeighborhood}
                  />
                </View>
              </View>

              <Text style={styles.label}>Work</Text>
              <TextInput style={styles.input} value={regJob} onChangeText={setRegJob} />

              <Text style={styles.label}>Dating intent</Text>
              <View style={styles.intentList}>
                {intents.map((item) => {
                  const selected = regIntent === item;
                  return (
                    <Pressable
                      key={item}
                      style={[styles.intentPill, selected && styles.intentPillActive]}
                      onPress={() => setRegIntent(item)}
                    >
                      <Text
                        style={[styles.intentPillText, selected && styles.intentPillTextActive]}
                      >
                        {item}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Pressable
                style={[styles.primaryBtn, busy && styles.disabledBtn]}
                onPress={() => void handleRegister()}
                disabled={busy}
              >
                <Text style={styles.primaryBtnText}>
                  {busy ? 'Creating account...' : 'Create profile'}
                </Text>
              </Pressable>
            </View>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bgCanvas,
  },
  scrollContent: {
    paddingHorizontal: 16,
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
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
    fontSize: 24,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  apiPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.bgMuted,
    borderWidth: 1,
    borderColor: colors.border,
  },
  apiPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  apiBox: {
    backgroundColor: colors.bgCard,
    borderRadius: radii.md,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 14,
  },
  apiHint: {
    fontSize: 12,
    color: colors.textMuted,
    marginBottom: 8,
  },
  apiRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  smallDarkBtn: {
    backgroundColor: colors.textPrimary,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: radii.sm,
  },
  smallDarkBtnText: {
    color: colors.white,
    fontSize: 13,
    fontWeight: '600',
  },
  savedNote: {
    marginTop: 6,
    fontSize: 12,
    color: colors.success,
    fontWeight: '600',
  },
  motionCard: {
    backgroundColor: colors.bgCard,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    marginBottom: 16,
  },
  videoFrame: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: radii.md,
    overflow: 'hidden',
    backgroundColor: colors.textPrimary,
  },
  video: {
    width: '100%',
    height: '100%',
  },
  motionFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingTop: 12,
    paddingHorizontal: 4,
  },
  heroTitle: {
    fontFamily: fonts.serif,
    fontSize: 21,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  heroLead: {
    fontSize: 13,
    lineHeight: 19,
    color: colors.textSecondary,
  },
  playBtn: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bgCanvas,
  },
  authCard: {
    backgroundColor: colors.bgCard,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 18,
  },
  tabSwitch: {
    flexDirection: 'row',
    backgroundColor: colors.bgMuted,
    padding: 4,
    borderRadius: radii.pill,
    marginBottom: 16,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: radii.pill,
    alignItems: 'center',
  },
  tabBtnActive: {
    backgroundColor: colors.bgCard,
  },
  tabBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  tabBtnTextActive: {
    color: colors.textPrimary,
  },
  errorBanner: {
    backgroundColor: colors.dangerBg,
    borderRadius: radii.sm,
    padding: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(179, 56, 56, 0.28)',
  },
  errorText: {
    fontSize: 13,
    color: colors.danger,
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
    backgroundColor: colors.white,
    borderRadius: radii.sm,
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
  intentList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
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
  intentPillText: {
    fontSize: 12,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  intentPillTextActive: {
    color: colors.white,
  },
  primaryBtn: {
    backgroundColor: colors.accent,
    borderRadius: radii.pill,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 4,
  },
  primaryBtnText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: '600',
  },
  disabledBtn: {
    opacity: 0.55,
  },
  demoSection: {
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: 1,
    borderColor: colors.border,
  },
  demoHeading: {
    fontSize: 12,
    color: colors.textMuted,
    marginBottom: 10,
    fontWeight: '500',
  },
  demoRow: {
    flexDirection: 'row',
    gap: 10,
  },
  secondaryBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.bgCanvas,
    borderRadius: radii.pill,
    paddingVertical: 10,
    alignItems: 'center',
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
});

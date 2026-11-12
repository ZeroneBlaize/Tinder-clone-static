import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useRef } from 'react';
import { Animated, Image, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { resolveMediaUrl } from '../lib/apiClient';
import { colors, fonts, radii } from '../theme/tokens';
import type { Profile } from '../types';

interface SwipeDeckCardProps {
  profiles: Profile[];
  rosesRemaining: number;
  busy: boolean;
  onPass: () => Promise<void>;
  onOpenNote: (profile: Profile, kind: 'like' | 'rose') => void;
}

const SWIPE_COMMIT_X = 96;
const SWIPE_COMMIT_UP = -84;

export function SwipeDeckCard({
  profiles,
  rosesRemaining,
  busy,
  onPass,
  onOpenNote,
}: SwipeDeckCardProps) {
  const current = profiles[0] ?? null;
  const nextProfile = profiles[1] ?? null;

  const pan = useRef(new Animated.ValueXY()).current;
  const busyRef = useRef(busy);
  const rosesRef = useRef(rosesRemaining);
  const currentRef = useRef(current);
  const onPassRef = useRef(onPass);
  const onOpenNoteRef = useRef(onOpenNote);

  useEffect(() => {
    busyRef.current = busy;
    rosesRef.current = rosesRemaining;
    currentRef.current = current;
    onPassRef.current = onPass;
    onOpenNoteRef.current = onOpenNote;
  }, [busy, current, onOpenNote, onPass, rosesRemaining]);

  useEffect(() => {
    pan.setValue({ x: 0, y: 0 });
  }, [current?.id, pan]);

  const triggerLeftSwipe = () => {
    if (busyRef.current || !currentRef.current) return;
    Animated.timing(pan, {
      toValue: { x: -420, y: 30 },
      duration: 180,
      useNativeDriver: false,
    }).start(() => {
      void onPassRef.current();
    });
  };

  const panResponder = useMemo(() => {
    const springBack = () => {
      Animated.spring(pan, {
        toValue: { x: 0, y: 0 },
        useNativeDriver: false,
        friction: 6,
      }).start();
    };

    const swipeLeft = () => {
      if (busyRef.current || !currentRef.current) return;
      Animated.timing(pan, {
        toValue: { x: -420, y: 30 },
        duration: 180,
        useNativeDriver: false,
      }).start(() => {
        void onPassRef.current();
      });
    };

    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, gesture) =>
        !busyRef.current && (Math.abs(gesture.dx) > 8 || Math.abs(gesture.dy) > 8),
      onPanResponderMove: (_, gesture) => {
        pan.setValue({ x: gesture.dx, y: Math.min(40, gesture.dy) });
      },
      onPanResponderRelease: (_, gesture) => {
        const active = currentRef.current;
        if (!active) {
          springBack();
          return;
        }
        if (gesture.dx <= -SWIPE_COMMIT_X) {
          swipeLeft();
        } else if (gesture.dx >= SWIPE_COMMIT_X) {
          springBack();
          onOpenNoteRef.current(active, 'like');
        } else if (gesture.dy <= SWIPE_COMMIT_UP && rosesRef.current > 0) {
          springBack();
          onOpenNoteRef.current(active, 'rose');
        } else {
          springBack();
        }
      },
      onPanResponderTerminate: springBack,
    });
  }, [pan]);

  if (!current) return null;

  const rotate = pan.x.interpolate({
    inputRange: [-240, 0, 240],
    outputRange: ['-10deg', '0deg', '10deg'],
  });

  const likeOpacity = pan.x.interpolate({
    inputRange: [24, 96],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });

  const passOpacity = pan.x.interpolate({
    inputRange: [-96, -24],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });

  const roseOpacity = pan.y.interpolate({
    inputRange: [-96, -32],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });

  const leadPhoto = current.photos[0];
  const leadPrompt = current.prompts[0];

  return (
    <View style={styles.wrapper}>
      <View style={styles.deckArea}>
        {nextProfile ? (
          <View style={styles.underCard} pointerEvents="none">
            {nextProfile.photos[0] ? (
              <Image
                source={{ uri: resolveMediaUrl(nextProfile.photos[0].url) }}
                style={styles.underPhoto}
                resizeMode="cover"
              />
            ) : null}
          </View>
        ) : null}

        <Animated.View
          {...panResponder.panHandlers}
          style={[
            styles.card,
            {
              transform: [{ translateX: pan.x }, { translateY: pan.y }, { rotate }],
            },
          ]}
        >
          <Animated.View style={[styles.stamp, styles.stampLike, { opacity: likeOpacity }]}>
            <Text style={[styles.stampText, { color: colors.accent }]}>LIKE</Text>
          </Animated.View>

          <Animated.View style={[styles.stamp, styles.stampPass, { opacity: passOpacity }]}>
            <Text style={[styles.stampText, { color: colors.danger }]}>PASS</Text>
          </Animated.View>

          <Animated.View style={[styles.stamp, styles.stampRose, { opacity: roseOpacity }]}>
            <Text style={[styles.stampText, { color: colors.roseGold }]}>ROSE</Text>
          </Animated.View>

          {leadPhoto ? (
            <View style={styles.photoBox}>
              <Image
                source={{ uri: resolveMediaUrl(leadPhoto.url) }}
                style={styles.photo}
                resizeMode="cover"
              />
              <View style={styles.intentBadge}>
                <Text style={styles.intentText}>{current.intent}</Text>
              </View>
            </View>
          ) : null}

          <View style={styles.body}>
            <Text style={styles.name}>
              {current.displayName}, {current.age}
            </Text>
            <Text style={styles.meta}>
              {current.neighborhood ? `${current.neighborhood}, ` : ''}
              {current.city} - {current.jobTitle}
            </Text>

            {leadPrompt ? (
              <View style={styles.promptBox}>
                <Text style={styles.promptQ}>{leadPrompt.question}</Text>
                <Text style={styles.promptA} numberOfLines={3}>
                  {leadPrompt.answer}
                </Text>
              </View>
            ) : null}
          </View>
        </Animated.View>
      </View>

      <View style={styles.dock}>
        <Pressable
          style={[styles.dockBtn, styles.passBtn]}
          onPress={triggerLeftSwipe}
          disabled={busy}
          accessibilityLabel={`Pass on ${current.displayName}`}
        >
          <Ionicons name="close" size={26} color={colors.danger} />
        </Pressable>

        <Pressable
          style={[styles.dockBtn, styles.roseBtn, rosesRemaining <= 0 && styles.disabledBtn]}
          onPress={() => onOpenNote(current, 'rose')}
          disabled={busy || rosesRemaining <= 0}
          accessibilityLabel={`Send Rose to ${current.displayName}`}
        >
          <Ionicons name="flame" size={22} color={colors.roseGold} />
        </Pressable>

        <Pressable
          style={[styles.dockBtn, styles.likeBtn]}
          onPress={() => onOpenNote(current, 'like')}
          disabled={busy}
          accessibilityLabel={`Like ${current.displayName}`}
        >
          <Ionicons name="heart" size={24} color={colors.white} />
        </Pressable>
      </View>

      <Text style={styles.hint}>
        Swipe left to Pass, right to Like with a note, or up to send a Rose.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
  },
  deckArea: {
    width: '100%',
    minHeight: 420,
    position: 'relative',
    justifyContent: 'center',
  },
  underCard: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    bottom: 0,
    borderRadius: radii.lg,
    backgroundColor: colors.bgCard,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    opacity: 0.55,
    transform: [{ scale: 0.96 }],
  },
  underPhoto: {
    width: '100%',
    height: 250,
  },
  card: {
    backgroundColor: colors.bgCard,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  stamp: {
    position: 'absolute',
    zIndex: 10,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: radii.sm,
    borderWidth: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
  },
  stampLike: {
    top: 22,
    left: 18,
    borderColor: colors.accent,
    transform: [{ rotate: '-10deg' }],
  },
  stampPass: {
    top: 22,
    right: 18,
    borderColor: colors.danger,
    transform: [{ rotate: '10deg' }],
  },
  stampRose: {
    bottom: 180,
    alignSelf: 'center',
    borderColor: colors.roseGold,
  },
  stampText: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  photoBox: {
    position: 'relative',
  },
  photo: {
    width: '100%',
    height: 250,
    backgroundColor: colors.bgMuted,
  },
  intentBadge: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    backgroundColor: 'rgba(23, 20, 18, 0.78)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
  },
  intentText: {
    color: colors.white,
    fontSize: 11,
    fontWeight: '600',
  },
  body: {
    padding: 16,
  },
  name: {
    fontFamily: fonts.serif,
    fontSize: 22,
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
  },
  promptQ: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textMuted,
    marginBottom: 4,
  },
  promptA: {
    fontFamily: fonts.serif,
    fontSize: 16,
    lineHeight: 22,
    color: colors.textPrimary,
  },
  dock: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
    marginTop: 16,
  },
  dockBtn: {
    width: 56,
    height: 56,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  passBtn: {
    backgroundColor: colors.bgCard,
    borderColor: 'rgba(179, 56, 56, 0.35)',
  },
  roseBtn: {
    width: 48,
    height: 48,
    backgroundColor: colors.roseTint,
    borderColor: 'rgba(178, 82, 41, 0.35)',
  },
  likeBtn: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  disabledBtn: {
    opacity: 0.45,
  },
  hint: {
    marginTop: 10,
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'center',
  },
});

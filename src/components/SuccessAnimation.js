import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, fontWeights, spacing, shadows } from '../utils/theme';
import { useLanguage } from '../context/LanguageContext';

/**
 * Success animation displayed after event creation
 * Brief, clear feedback for seniors
 */
export default function SuccessAnimation({ eventTitle }) {
  const { t } = useLanguage();
  const scaleAnim = useRef(new Animated.Value(0)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const checkAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Sequence: fade in circle, then show checkmark
    Animated.sequence([
      Animated.parallel([
        Animated.spring(scaleAnim, {
          toValue: 1,
          tension: 50,
          friction: 7,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
      ]),
      Animated.spring(checkAnim, {
        toValue: 1,
        tension: 100,
        friction: 5,
        useNativeDriver: true,
      }),
    ]).start();
  }, [scaleAnim, opacityAnim, checkAnim]);

  return (
    <View style={styles.container}>
      {/* Animated circle with checkmark */}
      <Animated.View
        style={[
          styles.circle,
          {
            transform: [{ scale: scaleAnim }],
            opacity: opacityAnim,
          },
        ]}
      >
        <Animated.View style={{ transform: [{ scale: checkAnim }] }}>
          <Ionicons name="checkmark" size={72} color={colors.white} />
        </Animated.View>
      </Animated.View>

      {/* Title */}
      <Animated.Text style={[styles.title, { opacity: opacityAnim }]}>
        {t('eventAdded')}
      </Animated.Text>

      {/* Event name */}
      {eventTitle && (
        <Animated.Text style={[styles.eventTitle, { opacity: opacityAnim }]}>
          {eventTitle}
        </Animated.Text>
      )}

      {/* Subtitle */}
      <Animated.Text style={[styles.subtitle, { opacity: opacityAnim }]}>
        {t('addedToCalendar')}
      </Animated.Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  circle: {
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: colors.success,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xxl,
    ...shadows.xl,
  },
  title: {
    fontSize: fonts.title,
    fontWeight: fontWeights.bold,
    color: colors.success,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  eventTitle: {
    fontSize: fonts.xl,
    fontWeight: fontWeights.medium,
    color: colors.text,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  subtitle: {
    fontSize: fonts.lg,
    color: colors.textSecondary,
    textAlign: 'center',
  },
});

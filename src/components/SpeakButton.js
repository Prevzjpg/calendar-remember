import React from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, fontWeights, spacing, shadows } from '../utils/theme';

/**
 * Large speak button for voice input — no animations
 * Tap to start, tap again to stop
 */
export default function SpeakButton({
  state = 'idle', // 'idle' | 'listening' | 'processing'
  onPress,
  onStop,
  disabled = false,
  label = '',
  hintText = '',
}) {
  const isListening = state === 'listening';
  const isProcessing = state === 'processing';

  const handlePress = () => {
    if (isListening && onStop) {
      onStop();
    } else if (!isListening && !isProcessing && onPress) {
      onPress();
    }
  };

  const getButtonColor = () => {
    if (isListening) return colors.error;
    if (isProcessing) return colors.textMuted;
    return colors.primary;
  };

  const getIconName = () => {
    if (isListening) return 'stop';
    if (isProcessing) return 'sync';
    return 'mic-outline';
  };

  const getStatusText = () => {
    if (label) return label;
    if (isListening) return 'Tap to Stop';
    if (isProcessing) return 'Understanding...';
    return 'Tap to Speak';
  };

  const displayHint = hintText;

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={[
          styles.button,
          { backgroundColor: getButtonColor() },
          disabled && styles.disabled,
        ]}
        onPress={handlePress}
        disabled={disabled || isProcessing}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel={getStatusText()}
        accessibilityState={{ disabled }}
        accessibilityHint={isListening ? 'Tap to stop recording' : 'Tap to start voice input'}
      >
        <Ionicons name={getIconName()} size={72} color={colors.white} />
      </TouchableOpacity>

      <Text style={[styles.statusText, isListening && styles.statusTextListening]}>
        {getStatusText()}
      </Text>

      {displayHint ? (
        <View style={styles.hintContainer}>
          <Text style={styles.hintText}>{displayHint}</Text>
        </View>
      ) : null}
    </View>
  );
}

const BUTTON_SIZE = 180;

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  button: {
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    borderRadius: BUTTON_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.xl,
  },
  disabled: {
    opacity: 0.5,
  },
  statusText: {
    marginTop: spacing.xl,
    fontSize: fonts.xl,
    fontWeight: fontWeights.bold,
    color: colors.text,
    textAlign: 'center',
  },
  statusTextListening: {
    color: colors.error,
  },
  hintContainer: {
    marginTop: spacing.lg,
    paddingHorizontal: spacing.xl,
  },
  hintText: {
    fontSize: fonts.md,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: fonts.md * 1.5,
  },
});

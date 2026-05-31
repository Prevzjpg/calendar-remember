import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useCalendar } from '../context/CalendarContext';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { colors, fonts, fontWeights, spacing, borderRadius, shadows } from '../utils/theme';

export default function CalendarHeader() {
  const { user } = useAuth();
  const { language } = useLanguage();
  const {
    activeCalendar,
    accessibleCalendars,
    role,
    canEdit,
    switchCalendar,
  } = useCalendar();
  const [showPicker, setShowPicker] = useState(false);

  const hasMultipleCalendars = accessibleCalendars.length > 1;
  const isOwnCalendar = activeCalendar?.ownerId === user?.uid;

  const calendarName = isOwnCalendar
    ? (language === 'fr' ? 'Mon calendrier' : 'My Calendar')
    : (activeCalendar?.ownerName || 'Calendar');

  const roleLabel = !isOwnCalendar
    ? (role === 'editor'
        ? (language === 'fr' ? 'Éditeur' : 'Editor')
        : (language === 'fr' ? 'Lecture seule' : 'View only'))
    : null;

  const handleSelect = (calendarId) => {
    switchCalendar(calendarId);
    setShowPicker(false);
  };

  return (
    <>
      <TouchableOpacity
        style={styles.container}
        onPress={() => hasMultipleCalendars && setShowPicker(true)}
        disabled={!hasMultipleCalendars}
        activeOpacity={hasMultipleCalendars ? 0.7 : 1}
      >
        <View style={styles.calendarIcon}>
          <Ionicons name="calendar" size={20} color={colors.primary} />
        </View>
        <View style={styles.textContainer}>
          <Text style={styles.calendarName} numberOfLines={1}>
            {calendarName}
          </Text>
          {roleLabel && (
            <Text style={styles.roleLabel}>{roleLabel}</Text>
          )}
        </View>
        {hasMultipleCalendars && (
          <Ionicons name="chevron-down" size={20} color={colors.textMuted} />
        )}
      </TouchableOpacity>

      {/* Calendar Picker Modal */}
      <Modal
        visible={showPicker}
        transparent
        animationType="fade"
        onRequestClose={() => setShowPicker(false)}
      >
        <Pressable style={styles.overlay} onPress={() => setShowPicker(false)}>
          <View style={styles.pickerContainer}>
            <Text style={styles.pickerTitle}>
              {language === 'fr' ? 'Calendriers' : 'Calendars'}
            </Text>
            {accessibleCalendars.map((cal) => {
              const isOwn = cal.ownerId === user?.uid;
              const isActive = cal.id === activeCalendar?.id;
              const name = isOwn
                ? (language === 'fr' ? 'Mon calendrier' : 'My Calendar')
                : (cal.ownerName || 'Calendar');

              return (
                <TouchableOpacity
                  key={cal.id}
                  style={[styles.pickerItem, isActive && styles.pickerItemActive]}
                  onPress={() => handleSelect(cal.id)}
                >
                  <View style={styles.pickerItemIcon}>
                    <Ionicons
                      name="calendar"
                      size={20}
                      color={isActive ? colors.primary : colors.textMuted}
                    />
                  </View>
                  <View style={styles.pickerItemText}>
                    <Text style={[styles.pickerItemName, isActive && styles.pickerItemNameActive]}>
                      {name}
                    </Text>
                    {!isOwn && (
                      <Text style={styles.pickerItemRole}>
                        {cal.role === 'editor'
                          ? (language === 'fr' ? 'Éditeur' : 'Editor')
                          : (language === 'fr' ? 'Lecteur' : 'Viewer')}
                      </Text>
                    )}
                  </View>
                  {isActive && (
                    <Ionicons name="checkmark" size={22} color={colors.primary} />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    ...shadows.sm,
  },
  calendarIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  textContainer: {
    flex: 1,
  },
  calendarName: {
    fontSize: fonts.md,
    fontWeight: fontWeights.semibold,
    color: colors.text,
  },
  roleLabel: {
    fontSize: fonts.xs,
    color: colors.textMuted,
    marginTop: 2,
  },

  // Picker modal
  overlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  pickerContainer: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    ...shadows.xl,
  },
  pickerTitle: {
    fontSize: fonts.lg,
    fontWeight: fontWeights.bold,
    color: colors.text,
    marginBottom: spacing.lg,
  },
  pickerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.xs,
  },
  pickerItemActive: {
    backgroundColor: colors.primaryLight,
  },
  pickerItemIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  pickerItemText: {
    flex: 1,
  },
  pickerItemName: {
    fontSize: fonts.md,
    fontWeight: fontWeights.medium,
    color: colors.text,
  },
  pickerItemNameActive: {
    fontWeight: fontWeights.semibold,
    color: colors.primary,
  },
  pickerItemRole: {
    fontSize: fonts.xs,
    color: colors.textMuted,
    marginTop: 2,
  },
});

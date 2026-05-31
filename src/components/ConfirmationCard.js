import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, fontWeights, spacing, borderRadius, shadows } from '../utils/theme';
import { formatDateForDisplay, formatTimeForDisplay } from '../utils/dateUtils';
import { REMINDER_OPTIONS, IMPORTANCE_LEVELS } from '../utils/constants';
import BigButton from './BigButton';
import { useLanguage } from '../context/LanguageContext';

/**
 * Arrow button for incrementing/decrementing values
 */
function ArrowButton({ direction, onPress }) {
  return (
    <TouchableOpacity
      style={styles.arrowButton}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <Ionicons
        name={direction === 'up' ? 'chevron-up' : 'chevron-down'}
        size={32}
        color={colors.white}
      />
    </TouchableOpacity>
  );
}

/**
 * Compact adjustable row: icon + value + arrows
 */
function AdjustableRow({ value, onUp, onDown, iconName }) {
  return (
    <View style={styles.adjustableRow}>
      <View style={styles.rowIconContainer}>
        <Ionicons name={iconName} size={24} color={colors.primary} />
      </View>
      <Text style={styles.rowValue} numberOfLines={1}>{value}</Text>
      <View style={styles.arrowsContainer}>
        <ArrowButton direction="down" onPress={onDown} />
        <ArrowButton direction="up" onPress={onUp} />
      </View>
    </View>
  );
}

/**
 * Format reminders for compact display
 */
function formatRemindersCompact(reminders, language) {
  if (!reminders || reminders.length === 0) {
    return language === 'fr' ? 'Aucun rappel' : 'No reminders';
  }

  const formatOne = (minutes) => {
    if (minutes >= 1440) {
      const days = Math.floor(minutes / 1440);
      return language === 'fr' ? `${days}j` : `${days}d`;
    }
    if (minutes >= 60) {
      const hours = Math.floor(minutes / 60);
      return `${hours}h`;
    }
    return `${minutes}min`;
  };

  return reminders.map(formatOne).join(', ') + (language === 'fr' ? ' avant' : ' before');
}

/**
 * Mini week calendar — highlights the event date in green
 */
function WeekCalendar({ date, language }) {
  const isFr = language === 'fr';

  // Find Monday of the week containing `date`
  const weekStart = new Date(date);
  const dow = weekStart.getDay(); // 0=Sun
  const diffToMonday = dow === 0 ? -6 : 1 - dow;
  weekStart.setDate(weekStart.getDate() + diffToMonday);

  // Build 7-day array Mon→Sun
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart);
    d.setDate(weekStart.getDate() + i);
    return d;
  });

  const DOW = isFr
    ? ['Lu', 'Ma', 'Me', 'Je', 'Ve', 'Sa', 'Di']
    : ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

  const today = new Date();
  const sameDay = (a, b) => a.toDateString() === b.toDateString();

  const monthLabel = date.toLocaleDateString(isFr ? 'fr-FR' : 'en-US', {
    month: 'long',
    year: 'numeric',
  });

  return (
    <View style={styles.weekCalCard}>
      <Text style={styles.weekMonthLabel}>{monthLabel}</Text>
      <View style={styles.weekRow}>
        {days.map((d, i) => {
          const selected = sameDay(d, date);
          const isToday = sameDay(d, today);
          return (
            <View key={i} style={styles.weekDayCol}>
              <Text style={styles.weekDowText}>{DOW[i]}</Text>
              <View style={[
                styles.weekDayCircle,
                selected && styles.weekDaySelected,
                isToday && !selected && styles.weekDayToday,
              ]}>
                <Text style={[
                  styles.weekDayNum,
                  selected && styles.weekDayNumSelected,
                  isToday && !selected && styles.weekDayNumToday,
                ]}>
                  {d.getDate()}
                </Text>
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

/**
 * Reminder selection modal
 */
function ReminderModal({ visible, onClose, selectedReminders, onToggle, language, scrollRef }) {
  useEffect(() => {
    if (visible && scrollRef?.current) {
      // Auto-scroll to show the modal content
      setTimeout(() => {
        scrollRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [visible, scrollRef]);

  if (!visible) return null;

  return (
    <View style={styles.reminderModalContainer}>
      <View style={styles.reminderModalHeader}>
        <Text style={styles.reminderModalTitle}>
          {language === 'fr' ? 'Choisir les rappels' : 'Choose reminders'}
        </Text>
        <TouchableOpacity onPress={onClose} style={styles.reminderCloseButton}>
          <Ionicons name="checkmark-circle" size={32} color={colors.success} />
        </TouchableOpacity>
      </View>
      {REMINDER_OPTIONS.map((option) => {
        const isSelected = selectedReminders.includes(option.minutes);
        return (
          <TouchableOpacity
            key={option.minutes}
            style={[styles.reminderOption, isSelected && styles.reminderOptionSelected]}
            onPress={() => onToggle(option.minutes)}
            activeOpacity={0.7}
          >
            <Ionicons
              name={isSelected ? 'checkbox' : 'square-outline'}
              size={28}
              color={isSelected ? colors.primary : colors.textMuted}
            />
            <Text style={[styles.reminderOptionText, isSelected && styles.reminderOptionTextSelected]}>
              {language === 'fr' ? option.labelFr : option.labelEn}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

/**
 * Simple, senior-friendly confirmation card
 * KISS: Keep It Simple Stupid
 */
export default function ConfirmationCard({
  event,
  onConfirm,
  onCancel,
}) {
  const { t, language } = useLanguage();
  const scrollRef = useRef(null);

  // Local editable state
  const [title, setTitle] = useState('');
  const [startDate, setStartDate] = useState(new Date());
  const [selectedReminders, setSelectedReminders] = useState([1440, 120]);
  const [showReminderPicker, setShowReminderPicker] = useState(false);
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [recurrenceRule, setRecurrenceRule] = useState(null);
  const [importance, setImportance] = useState('green');

  // Initialize from event
  useEffect(() => {
    if (event) {
      setTitle(event.title || '');
      setStartDate(new Date(event.startDate));
      setSelectedReminders(event.reminders || [1440, 120]);
      setLocation(event.location || '');
      setNotes(event.notes || '');
      setRecurrenceRule(event.recurrenceRule || null);
      setImportance(event.importance || 'green');
    }
  }, [event]);

  if (!event) return null;

  // Date adjustment (+/- 1 day)
  const adjustDate = (days) => {
    const newDate = new Date(startDate);
    newDate.setDate(newDate.getDate() + days);
    setStartDate(newDate);
  };

  // Time adjustment (+/- 30 min)
  const adjustTime = (minutes) => {
    const newDate = new Date(startDate);
    newDate.setMinutes(newDate.getMinutes() + minutes);
    setStartDate(newDate);
  };

  // Reminder toggle
  const toggleReminder = (minutes) => {
    setSelectedReminders(prev => {
      if (prev.includes(minutes)) {
        return prev.filter(m => m !== minutes);
      }
      return [...prev, minutes].sort((a, b) => b - a);
    });
  };

  // Handle confirm with edited values
  const handleConfirm = () => {
    const endDate = new Date(startDate);
    endDate.setHours(endDate.getHours() + 1);

    onConfirm({
      ...event,
      title: title.trim(),
      startDate,
      endDate,
      reminders: selectedReminders,
      location: location.trim(),
      notes: notes.trim(),
      recurrenceRule,
      importance,
    });
  };

  // Format recurrence for display
  const formatRecurrence = (rule) => {
    if (!rule || !rule.frequency) {
      return language === 'fr' ? 'Une seule fois' : 'One time';
    }
    const freq = rule.frequency.toLowerCase();
    const interval = rule.interval || 1;

    if (language === 'fr') {
      const freqMap = { daily: 'jour', weekly: 'semaine', monthly: 'mois', yearly: 'an' };
      const freqText = freqMap[freq] || freq;
      if (interval === 1) {
        return `Chaque ${freqText}`;
      }
      return `Tous les ${interval} ${freqText}s`;
    } else {
      if (interval === 1) {
        return `Every ${freq.replace('ly', '')}`;
      }
      return `Every ${interval} ${freq.replace('ly', '')}s`;
    }
  };

  const dateText = (() => {
    const locale = language === 'fr' ? 'fr-FR' : 'en-US';
    const weekday = startDate.toLocaleDateString(locale, { weekday: 'short' });
    const day = String(startDate.getDate()).padStart(2, '0');
    const month = String(startDate.getMonth() + 1).padStart(2, '0');
    const year = startDate.getFullYear();
    return `${weekday} ${day}/${month}/${year}`;
  })();
  const timeText = formatTimeForDisplay(startDate, language);
  const remindersText = formatRemindersCompact(selectedReminders, language);

  return (
    <ScrollView
      ref={scrollRef}
      style={styles.container}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {/* Title - editable, full width */}
      <View style={styles.titleCard}>
        <TextInput
          style={styles.titleInput}
          value={title}
          onChangeText={setTitle}
          placeholder={language === 'fr' ? 'Titre...' : 'Title...'}
          placeholderTextColor={colors.textMuted}
          multiline
          numberOfLines={2}
          maxLength={100}
        />
      </View>

      {/* Mini week calendar */}
      <WeekCalendar date={startDate} language={language} />

      {/* Date row */}
      <View style={styles.card}>
        <AdjustableRow
          value={dateText}
          onUp={() => adjustDate(1)}
          onDown={() => adjustDate(-1)}
          iconName="calendar"
        />
      </View>

      {/* Time row */}
      <View style={styles.card}>
        <AdjustableRow
          value={timeText}
          onUp={() => adjustTime(30)}
          onDown={() => adjustTime(-30)}
          iconName="time"
        />
      </View>

      {/* Location */}
      <View style={styles.card}>
        <View style={styles.infoRow}>
          <View style={styles.rowIconContainer}>
            <Ionicons name="location" size={24} color={colors.primary} />
          </View>
          <TextInput
            style={styles.infoInput}
            value={location}
            onChangeText={setLocation}
            placeholder={language === 'fr' ? 'Lieu...' : 'Location...'}
            placeholderTextColor={colors.textMuted}
          />
        </View>
      </View>

      {/* Notes */}
      <View style={styles.card}>
        <View style={styles.infoRow}>
          <View style={styles.rowIconContainer}>
            <Ionicons name="document-text" size={24} color={colors.primary} />
          </View>
          <TextInput
            style={styles.infoInput}
            value={notes}
            onChangeText={setNotes}
            placeholder={language === 'fr' ? 'Notes...' : 'Notes...'}
            placeholderTextColor={colors.textMuted}
            multiline
          />
        </View>
      </View>

      {/* Recurrence - if present */}
      {recurrenceRule && (
        <View style={styles.card}>
          <View style={styles.infoRow}>
            <View style={styles.rowIconContainer}>
              <Ionicons name="repeat" size={24} color={colors.primary} />
            </View>
            <Text style={styles.rowValue}>{formatRecurrence(recurrenceRule)}</Text>
          </View>
        </View>
      )}

      {/* Importance picker */}
      <View style={styles.card}>
        <Text style={styles.importanceLabel}>
          {language === 'fr' ? 'Niveau de suivi' : 'Follow-up level'}
        </Text>
        <View style={styles.importanceRow}>
          {IMPORTANCE_LEVELS.map((level) => {
            const selected = importance === level.key;
            return (
              <TouchableOpacity
                key={level.key}
                style={[
                  styles.importanceBtn,
                  { borderColor: level.color, backgroundColor: selected ? level.color : level.lightColor },
                ]}
                onPress={() => setImportance(level.key)}
                activeOpacity={0.8}
              >
                <Ionicons name={level.iconName} size={20} color={selected ? colors.white : level.color} />
                <Text style={[styles.importanceBtnLabel, { color: selected ? colors.white : level.color }]}>
                  {language === 'fr' ? level.labelFr : level.labelEn}
                </Text>
                <Text style={[styles.importanceBtnDesc, { color: selected ? colors.white : level.color, opacity: selected ? 0.85 : 0.7 }]}>
                  {language === 'fr' ? level.descFr : level.descEn}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Reminders - compact, tap to expand */}
      <TouchableOpacity
        style={styles.card}
        onPress={() => setShowReminderPicker(!showReminderPicker)}
        activeOpacity={0.8}
      >
        <View style={styles.reminderRow}>
          <View style={styles.rowIconContainer}>
            <Ionicons name="notifications" size={24} color={colors.primary} />
          </View>
          <Text style={styles.rowValue}>{remindersText}</Text>
          <Ionicons
            name={showReminderPicker ? 'chevron-up' : 'chevron-down'}
            size={24}
            color={colors.textMuted}
          />
        </View>
      </TouchableOpacity>

      {/* Reminder picker - inline expansion */}
      <ReminderModal
        visible={showReminderPicker}
        onClose={() => setShowReminderPicker(false)}
        selectedReminders={selectedReminders}
        onToggle={toggleReminder}
        language={language}
        scrollRef={scrollRef}
      />

      {/* Action Buttons */}
      <View style={styles.buttons}>
        <BigButton
          title={t('confirm')}
          onPress={handleConfirm}
          iconName="checkmark-circle"
          variant="success"
          disabled={!title.trim()}
        />
        <TouchableOpacity style={styles.cancelButton} onPress={onCancel}>
          <Text style={styles.cancelText}>{t('cancel')}</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  titleCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
    ...shadows.sm,
  },
  titleInput: {
    fontSize: fonts.xl,
    fontWeight: fontWeights.bold,
    color: colors.text,
    textAlign: 'center',
    minHeight: 50,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    ...shadows.sm,
  },
  adjustableRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rowIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  rowValue: {
    flex: 1,
    fontSize: fonts.lg,
    fontWeight: fontWeights.semibold,
    color: colors.text,
  },
  arrowsContainer: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  arrowButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reminderRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  infoInput: {
    flex: 1,
    fontSize: fonts.lg,
    fontWeight: fontWeights.semibold,
    color: colors.text,
    padding: 0,
  },
  reminderModalContainer: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
    ...shadows.md,
    borderWidth: 2,
    borderColor: colors.primary,
  },
  reminderModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  reminderModalTitle: {
    fontSize: fonts.lg,
    fontWeight: fontWeights.bold,
    color: colors.text,
  },
  reminderCloseButton: {
    padding: spacing.xs,
  },
  reminderOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    borderRadius: borderRadius.md,
  },
  reminderOptionSelected: {
    backgroundColor: colors.primaryLight,
  },
  reminderOptionText: {
    fontSize: fonts.md,
    color: colors.textSecondary,
    marginLeft: spacing.md,
  },
  reminderOptionTextSelected: {
    color: colors.text,
    fontWeight: fontWeights.semibold,
  },
  buttons: {
    marginTop: spacing.lg,
    marginBottom: spacing.xxl,
    gap: spacing.md,
  },
  cancelButton: {
    alignItems: 'center',
    paddingVertical: spacing.lg,
  },
  cancelText: {
    fontSize: fonts.lg,
    color: colors.textMuted,
    fontWeight: fontWeights.medium,
  },

  // ── Importance picker ─────────────────────────────────────────────────────
  importanceLabel: {
    fontSize: fonts.sm,
    fontWeight: fontWeights.semibold,
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: spacing.md,
  },
  importanceRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  importanceBtn: {
    flex: 1,
    borderWidth: 2,
    borderRadius: borderRadius.lg,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xs,
    alignItems: 'center',
    gap: spacing.xs,
  },
  importanceBtnLabel: {
    fontSize: fonts.sm,
    fontWeight: fontWeights.bold,
    textAlign: 'center',
  },
  importanceBtnDesc: {
    fontSize: 11,
    textAlign: 'center',
    lineHeight: 14,
  },

  // ── Week Calendar ──────────────────────────────────────────────────────────
  weekCalCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md,
    ...shadows.sm,
  },
  weekMonthLabel: {
    fontSize: fonts.sm,
    fontWeight: fontWeights.semibold,
    color: colors.textSecondary,
    textAlign: 'center',
    textTransform: 'capitalize',
    marginBottom: spacing.sm,
  },
  weekRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  weekDayCol: {
    alignItems: 'center',
    flex: 1,
  },
  weekDowText: {
    fontSize: fonts.xs,
    color: colors.textMuted,
    fontWeight: fontWeights.medium,
    marginBottom: spacing.xs,
  },
  weekDayCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekDaySelected: {
    backgroundColor: colors.success,
  },
  weekDayToday: {
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  weekDayNum: {
    fontSize: fonts.sm,
    color: colors.text,
    fontWeight: fontWeights.medium,
  },
  weekDayNumSelected: {
    color: colors.white,
    fontWeight: fontWeights.bold,
  },
  weekDayNumToday: {
    color: colors.primary,
    fontWeight: fontWeights.bold,
  },
});

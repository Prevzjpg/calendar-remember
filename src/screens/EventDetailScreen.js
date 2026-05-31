import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, fontWeights, spacing, borderRadius, shadows } from '../utils/theme';
import { useCalendar } from '../context/CalendarContext';
import { useCalendarEvents } from '../hooks/useCalendarEvents';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { TwilioService } from '../services/twilioService';
import { formatTimeForDisplay } from '../utils/dateUtils';
import { REMINDER_OPTIONS, IMPORTANCE_LEVELS } from '../utils/constants';

function formatReminderLabel(minutes, language) {
  const fr = language === 'fr';
  if (minutes === 0) return fr ? "Au moment de l'événement" : 'At event time';
  if (minutes >= 1440) {
    const days = Math.floor(minutes / 1440);
    return fr ? `${days} jour${days > 1 ? 's' : ''} avant` : `${days} day${days > 1 ? 's' : ''} before`;
  }
  if (minutes >= 60) {
    const hours = Math.floor(minutes / 60);
    return fr ? `${hours} heure${hours > 1 ? 's' : ''} avant` : `${hours} hour${hours > 1 ? 's' : ''} before`;
  }
  return fr ? `${minutes} minutes avant` : `${minutes} minutes before`;
}

function ArrowButton({ direction, onPress }) {
  return (
    <TouchableOpacity style={styles.arrowBtn} onPress={onPress} activeOpacity={0.7}>
      <Ionicons
        name={direction === 'up' ? 'chevron-up' : 'chevron-down'}
        size={26}
        color={colors.white}
      />
    </TouchableOpacity>
  );
}

export default function EventDetailScreen({ route, navigation }) {
  const { event: initialEvent } = route.params;
  const insets = useSafeAreaInsets();
  const { canEdit, updateEvent } = useCalendar();
  const { deleteEvent } = useCalendarEvents();
  const { userProfile } = useAuth();
  const { language } = useLanguage();

  // Local event state — updated after a successful save
  const [event, setEvent] = useState(initialEvent);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);

  const [form, setForm] = useState({
    title: initialEvent.title || '',
    startDate: initialEvent.startDate ? new Date(initialEvent.startDate) : new Date(),
    location: initialEvent.location || '',
    notes: initialEvent.notes || '',
    reminders: initialEvent.reminders || [30],
    importance: initialEvent.importance || 'green',
  });

  const adjustDate = (days) => setForm((f) => {
    const d = new Date(f.startDate);
    d.setDate(d.getDate() + days);
    return { ...f, startDate: d };
  });

  const adjustTime = (minutes) => setForm((f) => {
    const d = new Date(f.startDate);
    d.setMinutes(d.getMinutes() + minutes);
    return { ...f, startDate: d };
  });

  const toggleReminder = (minutes) => setForm((f) => ({
    ...f,
    reminders: f.reminders.includes(minutes)
      ? f.reminders.filter((m) => m !== minutes)
      : [...f.reminders, minutes].sort((a, b) => b - a),
  }));

  const startDate = event.startDate ? new Date(event.startDate) : null;
  const reminders = event.reminders || [30];
  const reminderMinutes = reminders[0];

  const displayDate = startDate?.toLocaleDateString(
    language === 'fr' ? 'fr-FR' : 'en-US',
    { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }
  );
  const displayTime = startDate?.toLocaleTimeString(
    language === 'fr' ? 'fr-FR' : 'en-US',
    { hour: '2-digit', minute: '2-digit' }
  );

  const startEditing = () => {
    setForm({
      title: event.title || '',
      startDate: event.startDate ? new Date(event.startDate) : new Date(),
      location: event.location || '',
      notes: event.notes || '',
      reminders: event.reminders || [30],
      importance: event.importance || 'green',
    });
    setEditing(true);
  };

  const handleSave = async () => {
    if (!form.title.trim()) {
      Alert.alert(
        language === 'fr' ? 'Titre requis' : 'Title required',
        language === 'fr' ? 'Veuillez entrer un titre.' : 'Please enter a title.'
      );
      return;
    }
    const newEnd = new Date(form.startDate.getTime() + 60 * 60 * 1000);

    setSaving(true);
    try {
      await updateEvent(event.id, {
        title: form.title.trim(),
        startDate: form.startDate,
        endDate: newEnd,
        location: form.location.trim(),
        notes: form.notes.trim(),
        reminders: form.reminders,
        importance: form.importance,
      });
      setEvent((prev) => ({
        ...prev,
        title: form.title.trim(),
        startDate: form.startDate.toISOString(),
        endDate: newEnd.toISOString(),
        location: form.location.trim(),
        notes: form.notes.trim(),
        reminders: form.reminders,
        importance: form.importance,
      }));
      setEditing(false);
    } catch {
      Alert.alert(
        language === 'fr' ? 'Erreur' : 'Error',
        language === 'fr' ? 'Impossible de sauvegarder.' : 'Could not save changes.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = () => {
    Alert.alert(
      language === 'fr' ? 'Supprimer' : 'Delete Event',
      language === 'fr' ? `Supprimer "${event.title}" ?` : `Delete "${event.title}"?`,
      [
        { text: language === 'fr' ? 'Annuler' : 'Cancel', style: 'cancel' },
        {
          text: language === 'fr' ? 'Supprimer' : 'Delete',
          style: 'destructive',
          onPress: async () => {
            await deleteEvent(event.id);
            navigation.goBack();
          },
        },
      ]
    );
  };

  const handleTestSMS = async () => {
    const phone = userProfile?.phoneNumber;
    if (!phone) {
      Alert.alert(
        language === 'fr' ? 'Pas de téléphone' : 'No phone number',
        language === 'fr'
          ? 'Ajoutez un numéro vérifié dans votre profil.'
          : 'Add a verified phone number in Profile first.'
      );
      return;
    }
    setSending(true);
    try {
      await TwilioService.sendEventReminder(phone, event.title, startDate, reminderMinutes);
      Alert.alert(
        language === 'fr' ? 'SMS envoyé !' : 'SMS sent!',
        language === 'fr' ? `SMS de test envoyé à ${phone}` : `Test SMS sent to ${phone}`
      );
    } catch {
      Alert.alert(
        language === 'fr' ? 'Erreur' : 'Error',
        language === 'fr' ? "Impossible d'envoyer le SMS." : 'Could not send SMS.'
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={[styles.container, { paddingTop: insets.top }]}>

        {/* Header */}
        <View style={styles.header}>
          {editing ? (
            <TouchableOpacity style={styles.headerBtn} onPress={() => setEditing(false)}>
              <Text style={styles.headerTextBtn}>
                {language === 'fr' ? 'Annuler' : 'Cancel'}
              </Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity style={styles.headerBtn} onPress={() => navigation.goBack()}>
              <Ionicons name="arrow-back" size={24} color={colors.text} />
            </TouchableOpacity>
          )}

          <Text style={styles.headerTitle}>
            {editing
              ? (language === 'fr' ? 'Modifier' : 'Edit')
              : (language === 'fr' ? 'Événement' : 'Event')}
          </Text>

          {canEdit ? (
            editing ? (
              <TouchableOpacity style={styles.headerBtn} onPress={handleSave} disabled={saving}>
                {saving
                  ? <ActivityIndicator size="small" color={colors.primary} />
                  : <Text style={[styles.headerTextBtn, { color: colors.primary, fontWeight: fontWeights.bold }]}>
                      {language === 'fr' ? 'Sauver' : 'Save'}
                    </Text>
                }
              </TouchableOpacity>
            ) : (
              <View style={styles.headerRight}>
                <TouchableOpacity style={styles.headerBtn} onPress={startEditing}>
                  <Ionicons name="pencil-outline" size={22} color={colors.primary} />
                </TouchableOpacity>
                <TouchableOpacity style={styles.headerBtn} onPress={handleDelete}>
                  <Ionicons name="trash-outline" size={22} color={colors.error} />
                </TouchableOpacity>
              </View>
            )
          ) : (
            <View style={styles.headerBtn} />
          )}
        </View>

        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {editing ? (
            /* ── Edit mode ── */
            <>
              <TextInput
                style={styles.titleInput}
                value={form.title}
                onChangeText={(v) => setForm((f) => ({ ...f, title: v }))}
                placeholder={language === 'fr' ? 'Titre' : 'Title'}
                placeholderTextColor={colors.textMuted}
                autoFocus
              />

              {/* Date picker */}
              <View style={styles.adjustCard}>
                <View style={styles.adjustIconWrap}>
                  <Ionicons name="calendar-outline" size={20} color={colors.primary} />
                </View>
                <Text style={styles.adjustValue}>
                  {form.startDate.toLocaleDateString(language === 'fr' ? 'fr-FR' : 'en-US', {
                    weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric',
                  })}
                </Text>
                <View style={styles.arrowsRow}>
                  <ArrowButton direction="down" onPress={() => adjustDate(-1)} />
                  <ArrowButton direction="up" onPress={() => adjustDate(1)} />
                </View>
              </View>

              {/* Time picker */}
              <View style={styles.adjustCard}>
                <View style={styles.adjustIconWrap}>
                  <Ionicons name="time-outline" size={20} color={colors.primary} />
                </View>
                <Text style={styles.adjustValue}>
                  {formatTimeForDisplay(form.startDate, language)}
                </Text>
                <View style={styles.arrowsRow}>
                  <ArrowButton direction="down" onPress={() => adjustTime(-30)} />
                  <ArrowButton direction="up" onPress={() => adjustTime(30)} />
                </View>
              </View>

              {/* Location + notes */}
              <View style={styles.infoCard}>
                <View style={styles.fieldRow}>
                  <Ionicons name="location-outline" size={20} color={colors.primary} />
                  <TextInput
                    style={styles.fieldInput}
                    value={form.location}
                    onChangeText={(v) => setForm((f) => ({ ...f, location: v }))}
                    placeholder={language === 'fr' ? 'Lieu (optionnel)' : 'Location (optional)'}
                    placeholderTextColor={colors.textMuted}
                  />
                </View>
                <View style={styles.fieldRow}>
                  <Ionicons name="document-text-outline" size={20} color={colors.primary} />
                  <TextInput
                    style={[styles.fieldInput, styles.fieldInputMultiline]}
                    value={form.notes}
                    onChangeText={(v) => setForm((f) => ({ ...f, notes: v }))}
                    placeholder={language === 'fr' ? 'Notes (optionnel)' : 'Notes (optional)'}
                    placeholderTextColor={colors.textMuted}
                    multiline
                  />
                </View>
              </View>

              {/* Importance */}
              <View style={styles.section}>
                <Text style={styles.sectionLabel}>
                  {language === 'fr' ? 'Niveau de suivi' : 'Follow-up level'}
                </Text>
                <View style={styles.importanceRow}>
                  {IMPORTANCE_LEVELS.map((level) => {
                    const selected = form.importance === level.key;
                    return (
                      <TouchableOpacity
                        key={level.key}
                        style={[
                          styles.importanceBtn,
                          { borderColor: level.color, backgroundColor: selected ? level.color : level.lightColor },
                        ]}
                        onPress={() => setForm((f) => ({ ...f, importance: level.key }))}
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

              {/* Reminders */}
              <View style={styles.section}>
                <Text style={styles.sectionLabel}>
                  {language === 'fr' ? 'Rappels' : 'Reminders'}
                </Text>
                {REMINDER_OPTIONS.map((option) => {
                  const isSelected = form.reminders.includes(option.minutes);
                  return (
                    <TouchableOpacity
                      key={option.minutes}
                      style={[styles.reminderOption, isSelected && styles.reminderOptionSelected]}
                      onPress={() => toggleReminder(option.minutes)}
                      activeOpacity={0.7}
                    >
                      <Ionicons
                        name={isSelected ? 'checkbox' : 'square-outline'}
                        size={24}
                        color={isSelected ? colors.primary : colors.textMuted}
                      />
                      <Text style={[styles.reminderOptionText, isSelected && styles.reminderOptionTextSelected]}>
                        {language === 'fr' ? option.labelFr : option.labelEn}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </>
          ) : (
            /* ── View mode ── */
            <>
              <Text style={styles.title}>{event.title}</Text>

              {/* Importance badge */}
              {(() => {
                const level = IMPORTANCE_LEVELS.find((l) => l.key === (event.importance || 'green'));
                if (!level) return null;
                return (
                  <View style={[styles.importanceBadge, { backgroundColor: level.lightColor, borderColor: level.color }]}>
                    <Ionicons name={level.iconName} size={16} color={level.color} />
                    <Text style={[styles.importanceBadgeText, { color: level.color }]}>
                      {language === 'fr' ? level.labelFr : level.labelEn}
                      {'  ·  '}
                      {language === 'fr' ? level.descFr : level.descEn}
                    </Text>
                  </View>
                );
              })()}

              <View style={styles.infoCard}>
                <View style={styles.infoRow}>
                  <Ionicons name="calendar-outline" size={20} color={colors.primary} />
                  <Text style={styles.infoText}>{displayDate}</Text>
                </View>
                <View style={styles.infoRow}>
                  <Ionicons name="time-outline" size={20} color={colors.primary} />
                  <Text style={styles.infoText}>{displayTime}</Text>
                </View>
                {event.location ? (
                  <View style={styles.infoRow}>
                    <Ionicons name="location-outline" size={20} color={colors.primary} />
                    <Text style={styles.infoText}>{event.location}</Text>
                  </View>
                ) : null}
                {event.notes ? (
                  <View style={styles.infoRow}>
                    <Ionicons name="document-text-outline" size={20} color={colors.primary} />
                    <Text style={styles.infoText}>{event.notes}</Text>
                  </View>
                ) : null}
              </View>
            </>
          )}

          {/* Reminders */}
          {reminders.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>
                {language === 'fr' ? 'Rappels' : 'Reminders'}
              </Text>
              {reminders.map((mins, i) => (
                <View key={i} style={styles.reminderRow}>
                  <Ionicons name="notifications-outline" size={18} color={colors.primary} />
                  <Text style={styles.reminderText}>{formatReminderLabel(mins, language)}</Text>
                </View>
              ))}
            </View>
          )}

          {/* Test SMS */}
          {userProfile?.phoneNumber && (
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Twilio</Text>
              <TouchableOpacity
                style={[styles.smsButton, sending && styles.smsButtonDisabled]}
                onPress={handleTestSMS}
                disabled={sending}
              >
                {sending ? (
                  <ActivityIndicator size="small" color={colors.white} />
                ) : (
                  <Ionicons name="chatbubble-outline" size={22} color={colors.white} />
                )}
                <Text style={styles.smsButtonText}>
                  {language === 'fr' ? 'Envoyer SMS de test' : 'Send test reminder SMS'}
                </Text>
              </TouchableOpacity>
              <Text style={styles.smsHint}>
                {language === 'fr'
                  ? `Simule le rappel "${formatReminderLabel(reminderMinutes, 'fr')}"`
                  : `Simulates the "${formatReminderLabel(reminderMinutes, 'en')}" reminder`}
              </Text>
            </View>
          )}
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerBtn: {
    minWidth: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: fonts.lg,
    fontWeight: fontWeights.bold,
    color: colors.text,
  },
  headerTextBtn: {
    fontSize: fonts.md,
    color: colors.textSecondary,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  scroll: {
    paddingHorizontal: spacing.lg,
    paddingBottom: 60,
  },

  // View mode
  title: {
    fontSize: 26,
    fontWeight: fontWeights.bold,
    color: colors.text,
    marginTop: spacing.xl,
    marginBottom: spacing.lg,
  },
  infoCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    gap: spacing.md,
    marginBottom: spacing.xl,
    ...shadows.sm,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  infoText: {
    fontSize: fonts.md,
    color: colors.text,
    flex: 1,
  },

  // Edit mode
  titleInput: {
    fontSize: 26,
    fontWeight: fontWeights.bold,
    color: colors.text,
    marginTop: spacing.xl,
    marginBottom: spacing.lg,
    borderBottomWidth: 2,
    borderBottomColor: colors.primary,
    paddingBottom: spacing.sm,
  },
  fieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  fieldInput: {
    flex: 1,
    fontSize: fonts.md,
    color: colors.text,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingVertical: spacing.sm,
  },
  fieldInputMultiline: {
    minHeight: 60,
    textAlignVertical: 'top',
  },

  // Importance badge (view mode)
  importanceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderWidth: 1.5,
    borderRadius: borderRadius.full,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.lg,
    gap: spacing.sm,
  },
  importanceBadgeText: {
    fontSize: fonts.sm,
    fontWeight: fontWeights.semibold,
  },

  // Importance picker (edit mode)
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

  // Arrow date/time picker
  adjustCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    ...shadows.sm,
  },
  adjustIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  adjustValue: {
    flex: 1,
    fontSize: fonts.md,
    fontWeight: fontWeights.semibold,
    color: colors.text,
  },
  arrowsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  arrowBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Reminder options in edit mode
  reminderOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    borderRadius: borderRadius.md,
    gap: spacing.md,
  },
  reminderOptionSelected: {
    backgroundColor: colors.primaryLight,
  },
  reminderOptionText: {
    fontSize: fonts.md,
    color: colors.textSecondary,
  },
  reminderOptionTextSelected: {
    color: colors.text,
    fontWeight: fontWeights.semibold,
  },

  // Reminders
  section: {
    marginBottom: spacing.xl,
  },
  sectionLabel: {
    fontSize: fonts.sm,
    fontWeight: fontWeights.semibold,
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: spacing.md,
  },
  reminderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  reminderText: {
    fontSize: fonts.md,
    color: colors.text,
  },

  // SMS button
  smsButton: {
    backgroundColor: colors.primary,
    borderRadius: borderRadius.lg,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    ...shadows.md,
  },
  smsButtonDisabled: {
    opacity: 0.6,
  },
  smsButtonText: {
    fontSize: fonts.lg,
    fontWeight: fontWeights.bold,
    color: colors.white,
  },
  smsHint: {
    fontSize: fonts.sm,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: spacing.sm,
  },
});

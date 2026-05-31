import React, { useState, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { colors, fonts, fontWeights, spacing, borderRadius, shadows } from '../utils/theme';
import { IMPORTANCE_LEVELS } from '../utils/constants';
import { formatTimeForDisplay } from '../utils/dateUtils';
import { useCalendarEvents } from '../hooks/useCalendarEvents';
import { useLanguage } from '../context/LanguageContext';
import CalendarHeader from '../components/CalendarHeader';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const GRID_PAD = spacing.lg;
const CELL_SIZE = Math.floor((SCREEN_WIDTH - GRID_PAD * 2) / 7);

// ─── Helpers ──────────────────────────────────────────────────────────────────

function toJSDate(value) {
  if (!value) return null;
  if (value?.toDate) return value.toDate();
  return new Date(value);
}

function isSameDay(d1, d2) {
  return (
    d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate()
  );
}

/** Returns 42-cell grid (6 weeks) for the given month. */
function buildGrid(year, month) {
  const firstDOW = new Date(year, month, 1).getDay(); // 0=Sun
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const grid = [];

  // Leading days from previous month
  for (let i = firstDOW - 1; i >= 0; i--) {
    grid.push({ date: new Date(year, month, -i), current: false });
  }
  // Current month
  for (let d = 1; d <= daysInMonth; d++) {
    grid.push({ date: new Date(year, month, d), current: true });
  }
  // Trailing days to fill 42 cells
  const tail = 42 - grid.length;
  for (let d = 1; d <= tail; d++) {
    grid.push({ date: new Date(year, month + 1, d), current: false });
  }
  return grid;
}

function monthYearLabel(year, month, language) {
  return new Date(year, month, 1).toLocaleDateString(
    language === 'fr' ? 'fr-FR' : 'en-US',
    { month: 'long', year: 'numeric' }
  );
}

function dayLabel(date, language) {
  return date.toLocaleDateString(language === 'fr' ? 'fr-FR' : 'en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

function smartDateLabel(date, language) {
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  if (isSameDay(date, today)) return language === 'fr' ? 'Aujourd\'hui' : 'Today';
  if (isSameDay(date, tomorrow)) return language === 'fr' ? 'Demain' : 'Tomorrow';
  return dayLabel(date, language);
}

// ─── Day Cell ─────────────────────────────────────────────────────────────────

function DayCell({ item, isSelected, isToday, hasEvents, onSelect }) {
  const { date, current } = item;
  return (
    <TouchableOpacity
      style={[styles.cell, { width: CELL_SIZE, height: CELL_SIZE }]}
      onPress={() => onSelect(date)}
      activeOpacity={0.7}
    >
      <View
        style={[
          styles.cellInner,
          isSelected && styles.cellSelected,
          isToday && !isSelected && styles.cellToday,
        ]}
      >
        <Text
          style={[
            styles.cellText,
            !current && styles.cellTextOther,
            isSelected && styles.cellTextSelected,
            isToday && !isSelected && styles.cellTextToday,
          ]}
        >
          {date.getDate()}
        </Text>
      </View>
      {hasEvents && (
        <View style={[styles.dot, isSelected && styles.dotSelected]} />
      )}
    </TouchableOpacity>
  );
}

// ─── Event Card ───────────────────────────────────────────────────────────────

const IMPORTANCE_COLOR = IMPORTANCE_LEVELS.reduce((acc, l) => { acc[l.key] = l.color; return acc; }, {});

function EventCard({ event, onMenuPress, language }) {
  const timeText = formatTimeForDisplay(event.startDate, language);
  const accentColor = IMPORTANCE_COLOR[event.importance] || colors.primary;

  return (
    <TouchableOpacity
      style={styles.eventCard}
      onPress={() => onMenuPress(event)}
      activeOpacity={0.8}
    >
      <View style={[styles.cardAccent, { backgroundColor: accentColor }]} />
      <View style={styles.cardContent}>
        <Text style={styles.eventTitle} numberOfLines={2}>
          {event.title}
        </Text>
        <View style={styles.eventMeta}>
          <View style={styles.metaItem}>
            <Ionicons name="time-outline" size={18} color={colors.primary} />
            <Text style={styles.metaText}>{timeText}</Text>
          </View>
          {event.location ? (
            <View style={styles.metaItem}>
              <Ionicons name="location-outline" size={18} color={colors.primary} />
              <Text style={styles.metaText} numberOfLines={1}>
                {event.location}
              </Text>
            </View>
          ) : null}
        </View>
      </View>
      <View style={styles.cardActions}>
        <Ionicons name="ellipsis-vertical" size={20} color={colors.textMuted} />
      </View>
    </TouchableOpacity>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

const DOW_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DOW_FR = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];

export default function EventsScreen() {
  const insets = useSafeAreaInsets();
  const { language } = useLanguage();
  const { events, isLoading, refreshEvents } = useCalendarEvents();
  const navigation = useNavigation();

  const today = useMemo(() => new Date(), []);
  const [selected, setSelected] = useState(today);
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());

  const grid = useMemo(() => buildGrid(viewYear, viewMonth), [viewYear, viewMonth]);

  // Set of "year-month-day" strings that have at least one event (for dots)
  const eventDayKeys = useMemo(() => {
    const set = new Set();
    events.forEach((e) => {
      const d = toJSDate(e.startDate);
      if (d) set.add(`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`);
    });
    return set;
  }, [events]);

  // Events for the selected day, sorted chronologically
  const selectedDayEvents = useMemo(() => {
    return events
      .filter((e) => {
        const d = toJSDate(e.startDate);
        return d && isSameDay(d, selected);
      })
      .sort((a, b) => toJSDate(a.startDate) - toJSDate(b.startDate));
  }, [events, selected]);

  const prevMonth = () => {
    if (viewMonth === 0) { setViewYear((y) => y - 1); setViewMonth(11); }
    else setViewMonth((m) => m - 1);
  };
  const nextMonth = () => {
    if (viewMonth === 11) { setViewYear((y) => y + 1); setViewMonth(0); }
    else setViewMonth((m) => m + 1);
  };

  // When tapping a day in a different month, jump to that month
  const handleSelectDay = useCallback((date) => {
    setSelected(date);
    if (date.getMonth() !== viewMonth || date.getFullYear() !== viewYear) {
      setViewMonth(date.getMonth());
      setViewYear(date.getFullYear());
    }
  }, [viewMonth, viewYear]);

  const handleOpenDetail = useCallback((event) => {
    navigation.navigate('EventDetail', {
      event: {
        ...event,
        startDate: toJSDate(event.startDate)?.toISOString(),
        endDate: toJSDate(event.endDate)?.toISOString(),
      },
    });
  }, [navigation]);

  const DOW = language === 'fr' ? DOW_FR : DOW_EN;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isLoading}
            onRefresh={refreshEvents}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
      >
        {/* App header */}
        <View style={[styles.appHeader, { paddingHorizontal: spacing.lg }]}>
          <CalendarHeader />
        </View>

        {/* Month navigation */}
        <View style={styles.monthNav}>
          <TouchableOpacity onPress={prevMonth} style={styles.navBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Ionicons name="chevron-back" size={26} color={colors.text} />
          </TouchableOpacity>
          <Text style={styles.monthTitle}>
            {monthYearLabel(viewYear, viewMonth, language)}
          </Text>
          <TouchableOpacity onPress={nextMonth} style={styles.navBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Ionicons name="chevron-forward" size={26} color={colors.text} />
          </TouchableOpacity>
        </View>

        {/* Day-of-week headers */}
        <View style={[styles.dowRow, { paddingHorizontal: GRID_PAD }]}>
          {DOW.map((d) => (
            <Text key={d} style={[styles.dowText, { width: CELL_SIZE }]}>
              {d}
            </Text>
          ))}
        </View>

        {/* Calendar grid */}
        <View style={[styles.grid, { paddingHorizontal: GRID_PAD }]}>
          {grid.map((item, idx) => {
            const k = `${item.date.getFullYear()}-${item.date.getMonth()}-${item.date.getDate()}`;
            return (
              <DayCell
                key={idx}
                item={item}
                isSelected={isSameDay(item.date, selected)}
                isToday={isSameDay(item.date, today)}
                hasEvents={eventDayKeys.has(k)}
                onSelect={handleSelectDay}
              />
            );
          })}
        </View>

        {/* Events for selected day */}
        <View style={[styles.eventsList, { paddingHorizontal: spacing.lg }]}>
          <Text style={[
            styles.upcomingHeader,
            isSameDay(selected, today) && styles.upcomingHeaderToday,
          ]}>
            {smartDateLabel(selected, language)}
          </Text>

          {selectedDayEvents.length === 0 ? (
            <View style={styles.emptyDay}>
              <Ionicons name="calendar-outline" size={36} color={colors.textMuted} />
              <Text style={styles.emptyDayText}>
                {language === 'fr' ? 'Aucun événement ce jour' : 'No events this day'}
              </Text>
            </View>
          ) : (
            selectedDayEvents.map((event, idx) => (
              <React.Fragment key={event.id}>
                <EventCard
                  event={event}
                  onMenuPress={handleOpenDetail}
                  language={language}
                />
                {idx < selectedDayEvents.length - 1 && <View style={styles.separator} />}
              </React.Fragment>
            ))
          )}
        </View>
      </ScrollView>

      {/* FAB — add event */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => navigation.navigate('Home')}
        activeOpacity={0.85}
      >
        <Ionicons name="add" size={32} color={colors.white} />
      </TouchableOpacity>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  appHeader: {
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },

  // Month navigation
  monthNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  navBtn: {
    padding: spacing.sm,
  },
  monthTitle: {
    fontSize: fonts.lg,
    fontWeight: fontWeights.bold,
    color: colors.text,
    textTransform: 'capitalize',
  },

  // Day-of-week header
  dowRow: {
    flexDirection: 'row',
    marginBottom: spacing.xs,
  },
  dowText: {
    fontSize: fonts.xs,
    fontWeight: fontWeights.semibold,
    color: colors.textMuted,
    textAlign: 'center',
  },

  // Grid
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  cell: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 3,
  },
  cellInner: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cellSelected: {
    backgroundColor: colors.primary,
  },
  cellToday: {
    borderWidth: 2,
    borderColor: colors.primary,
  },
  cellText: {
    fontSize: fonts.sm,
    color: colors.text,
  },
  cellTextOther: {
    color: colors.textMuted,
  },
  cellTextSelected: {
    color: colors.white,
    fontWeight: fontWeights.bold,
  },
  cellTextToday: {
    color: colors.primary,
    fontWeight: fontWeights.bold,
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.primary,
    marginTop: 2,
  },
  dotSelected: {
    backgroundColor: colors.white,
  },

  // Events list
  eventsList: {
    paddingBottom: 100,
    marginTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
  },
  upcomingHeader: {
    fontSize: fonts.lg,
    fontWeight: fontWeights.bold,
    color: colors.text,
    marginBottom: spacing.md,
    paddingHorizontal: spacing.xs,
    textTransform: 'capitalize',
  },
  upcomingHeaderToday: {
    color: colors.primary,
  },
  separator: {
    height: spacing.md,
  },
  eventCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    flexDirection: 'row',
    overflow: 'hidden',
    ...shadows.md,
  },
  cardAccent: {
    width: 4,
    backgroundColor: colors.primary,
  },
  cardContent: {
    flex: 1,
    padding: spacing.lg,
  },
  eventTitle: {
    fontSize: fonts.lg,
    fontWeight: fontWeights.semibold,
    color: colors.text,
    marginBottom: spacing.md,
  },
  eventMeta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.lg,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metaText: {
    fontSize: fonts.md,
    color: colors.textSecondary,
    marginLeft: spacing.sm,
  },
  cardActions: {
    padding: spacing.md,
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.sm,
  },
  // FAB
  fab: {
    position: 'absolute',
    bottom: spacing.xxl,
    right: spacing.lg,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.lg,
  },

  // Empty day
  emptyDay: {
    alignItems: 'center',
    paddingVertical: spacing.xxl,
    gap: spacing.md,
  },
  emptyDayText: {
    fontSize: fonts.md,
    color: colors.textMuted,
  },
});

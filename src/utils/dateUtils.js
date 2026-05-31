import { getCalendars } from 'expo-localization';

/**
 * Get the device's timezone
 */
export function getDeviceTimezone() {
  try {
    const calendars = getCalendars();
    if (calendars && calendars.length > 0 && calendars[0].timeZone) {
      return calendars[0].timeZone;
    }
  } catch (e) {
    // Fallback to Intl API
  }
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/**
 * Get current date/time as ISO string
 */
export function getCurrentDateTime() {
  return new Date().toISOString();
}

/**
 * Get day name from day index (0 = Monday, 6 = Sunday)
 * Week starts on Monday (ISO standard)
 */
function getDayName(dayIndex, language = 'en') {
  const days = {
    en: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
    fr: ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'],
  };
  return days[language]?.[dayIndex] || days.en[dayIndex];
}

/**
 * Get month name from month index (0-11)
 */
function getMonthName(monthIndex, language = 'en') {
  const months = {
    en: ['January', 'February', 'March', 'April', 'May', 'June',
         'July', 'August', 'September', 'October', 'November', 'December'],
    fr: ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
         'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'],
  };
  return months[language]?.[monthIndex] || months.en[monthIndex];
}

/**
 * Convert JS day (0=Sunday) to ISO day (0=Monday)
 */
function jsToIsoDayOfWeek(jsDay) {
  // JS: 0=Sun, 1=Mon, 2=Tue, 3=Wed, 4=Thu, 5=Fri, 6=Sat
  // ISO: 0=Mon, 1=Tue, 2=Wed, 3=Thu, 4=Fri, 5=Sat, 6=Sun
  return jsDay === 0 ? 6 : jsDay - 1;
}

/**
 * Get the date of next Monday (start of next week)
 */
function getNextMonday(fromDate) {
  const date = new Date(fromDate);
  const jsDay = date.getDay();
  const isoDay = jsToIsoDayOfWeek(jsDay);
  const daysUntilMonday = isoDay === 6 ? 1 : (7 - isoDay);
  date.setDate(date.getDate() + daysUntilMonday);
  return date;
}

/**
 * Format date as "Thu, Feb 26" (short, fits on one line)
 */
function formatFullDate(date, language = 'en') {
  const isoDay = jsToIsoDayOfWeek(date.getDay());
  const dayName = getDayName(isoDay, language).substring(0, 3);
  const monthName = getMonthName(date.getMonth(), language).substring(0, 3);
  const day = date.getDate();

  if (language === 'fr') {
    return `${dayName} ${day} ${monthName}`;  // "Jeu 26 Fév"
  }
  return `${dayName}, ${monthName} ${day}`;   // "Thu, Feb 26"
}

/**
 * Format date as ISO date string "2026-02-26" for Claude context
 */
function formatISODate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Format time as "3:30 PM" or "15:30"
 */
function formatTime(date, language = 'en') {
  const hours = date.getHours();
  const minutes = date.getMinutes();

  if (language === 'fr') {
    return `${hours}h${minutes.toString().padStart(2, '0')}`;
  }

  const period = hours >= 12 ? 'PM' : 'AM';
  const displayHours = hours % 12 || 12;
  return `${displayHours}:${minutes.toString().padStart(2, '0')} ${period}`;
}

/**
 * Generate comprehensive date context for Claude API
 * Includes today's info and next week calculations
 */
export function getDateContextForClaude(language = 'en') {
  const now = new Date();
  const isoDay = jsToIsoDayOfWeek(now.getDay());
  const dayName = getDayName(isoDay, language);
  const nextMonday = getNextMonday(now);

  // Calculate all days of next week
  const nextWeekDays = [];
  for (let i = 0; i < 7; i++) {
    const date = new Date(nextMonday);
    date.setDate(nextMonday.getDate() + i);
    const daysFromNow = Math.ceil((date - now) / (1000 * 60 * 60 * 24));
    nextWeekDays.push({
      name: getDayName(i, language),
      date: formatFullDate(date, language),
      daysFromNow,
    });
  }

  return {
    today: formatFullDate(now, language),
    isoToday: formatISODate(now), // e.g. "2026-02-26" — unambiguous for Claude
    currentTime: formatTime(now, language),
    dayOfWeek: dayName,
    dayNumber: isoDay + 1, // 1-7 (Monday=1, Sunday=7)
    timezone: getDeviceTimezone(),
    nextWeekStart: formatFullDate(nextMonday, language),
    nextWeekDays,
    isoDate: now.toISOString(),
  };
}

/**
 * Get locale string from language code
 */
function getLocale(language) {
  return language === 'fr' ? 'fr-FR' : 'en-US';
}

/**
 * Format a date for display (senior-friendly, large format)
 * Example: "Tuesday, February 11" or "Mardi 11 février"
 */
export function formatDateForDisplay(date, language = 'en') {
  if (!date) return '';
  const d = new Date(date);
  return d.toLocaleDateString(getLocale(language), {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

/**
 * Format a time for display
 * Example: "3:00 PM" or "15:00"
 */
export function formatTimeForDisplay(date, language = 'en') {
  if (!date) return '';
  const d = new Date(date);
  // French uses 24-hour format
  const hour12 = language !== 'fr';
  return d.toLocaleTimeString(getLocale(language), {
    hour: 'numeric',
    minute: '2-digit',
    hour12,
  });
}

/**
 * Format date and time together
 * Example: "Tuesday, February 11 at 3:00 PM" or "Mardi 11 février à 15:00"
 */
export function formatDateTimeForDisplay(date, language = 'en') {
  if (!date) return '';
  const connector = language === 'fr' ? 'à' : 'at';
  return `${formatDateForDisplay(date, language)} ${connector} ${formatTimeForDisplay(date, language)}`;
}

/**
 * Format reminder time for display
 * Example: "2 hours before" or "2 heures avant"
 */
export function formatReminderForDisplay(minutes, language = 'en') {
  const isFrench = language === 'fr';

  if (!minutes || minutes <= 0) {
    return isFrench ? 'Pas de rappel' : 'No reminder';
  }

  if (minutes < 60) {
    if (isFrench) {
      return `${minutes} minute${minutes === 1 ? '' : 's'} avant`;
    }
    return `${minutes} minute${minutes === 1 ? '' : 's'} before`;
  }

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  if (remainingMinutes === 0) {
    if (isFrench) {
      return `${hours} heure${hours === 1 ? '' : 's'} avant`;
    }
    return `${hours} hour${hours === 1 ? '' : 's'} before`;
  }

  if (isFrench) {
    return `${hours} heure${hours === 1 ? '' : 's'} ${remainingMinutes} minute${remainingMinutes === 1 ? '' : 's'} avant`;
  }
  return `${hours} hour${hours === 1 ? '' : 's'} ${remainingMinutes} minute${remainingMinutes === 1 ? '' : 's'} before`;
}

/**
 * Calculate end date from start date and duration
 */
export function calculateEndDate(startDate, durationHours = 1) {
  const start = new Date(startDate);
  const end = new Date(start.getTime() + durationHours * 60 * 60 * 1000);
  return end.toISOString();
}

/**
 * Check if a date is today
 */
export function isToday(date) {
  const d = new Date(date);
  const today = new Date();
  return (
    d.getDate() === today.getDate() &&
    d.getMonth() === today.getMonth() &&
    d.getFullYear() === today.getFullYear()
  );
}

/**
 * Check if a date is tomorrow
 */
export function isTomorrow(date) {
  const d = new Date(date);
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  return (
    d.getDate() === tomorrow.getDate() &&
    d.getMonth() === tomorrow.getMonth() &&
    d.getFullYear() === tomorrow.getFullYear()
  );
}

/**
 * Get a friendly relative date string
 * Example: "Today", "Tomorrow", or "Tuesday, February 11"
 */
export function getRelativeDateString(date, language = 'en') {
  const isFrench = language === 'fr';
  if (isToday(date)) return isFrench ? "Aujourd'hui" : 'Today';
  if (isTomorrow(date)) return isFrench ? 'Demain' : 'Tomorrow';
  return formatDateForDisplay(date, language);
}

/**
 * Check if a date is in the current week (Mon-Sun)
 */
export function isThisWeek(date) {
  const d = new Date(date);
  const now = new Date();

  // Get start of this week (Monday)
  const startOfWeek = new Date(now);
  const jsDay = now.getDay();
  const diffToMonday = jsDay === 0 ? -6 : 1 - jsDay;
  startOfWeek.setDate(now.getDate() + diffToMonday);
  startOfWeek.setHours(0, 0, 0, 0);

  // Get end of this week (Sunday)
  const endOfWeek = new Date(startOfWeek);
  endOfWeek.setDate(startOfWeek.getDate() + 6);
  endOfWeek.setHours(23, 59, 59, 999);

  return d >= startOfWeek && d <= endOfWeek;
}

/**
 * Check if a date is in next week (Mon-Sun)
 */
export function isNextWeek(date) {
  const d = new Date(date);
  const now = new Date();

  // Get start of next week
  const jsDay = now.getDay();
  const diffToMonday = jsDay === 0 ? 1 : 8 - jsDay;
  const startOfNextWeek = new Date(now);
  startOfNextWeek.setDate(now.getDate() + diffToMonday);
  startOfNextWeek.setHours(0, 0, 0, 0);

  const endOfNextWeek = new Date(startOfNextWeek);
  endOfNextWeek.setDate(startOfNextWeek.getDate() + 6);
  endOfNextWeek.setHours(23, 59, 59, 999);

  return d >= startOfNextWeek && d <= endOfNextWeek;
}

/**
 * Get the date group label for a date
 */
export function getDateGroup(date, language = 'en') {
  const isFrench = language === 'fr';
  if (isToday(date)) return isFrench ? "Aujourd'hui" : 'Today';
  if (isTomorrow(date)) return isFrench ? 'Demain' : 'Tomorrow';
  if (isThisWeek(date)) return isFrench ? 'Cette semaine' : 'This Week';
  if (isNextWeek(date)) return isFrench ? 'Semaine prochaine' : 'Next Week';
  return isFrench ? 'Plus tard' : 'Later';
}

/**
 * Group events by date period for SectionList
 * Returns: [{ title: "Today", data: [...events] }, ...]
 */
export function groupEventsByDate(events, language = 'en') {
  const groups = {};
  const groupOrder = [];

  for (const event of events) {
    const group = getDateGroup(event.startDate, language);
    if (!groups[group]) {
      groups[group] = [];
      groupOrder.push(group);
    }
    groups[group].push(event);
  }

  return groupOrder.map((title) => ({
    title,
    data: groups[title],
  }));
}

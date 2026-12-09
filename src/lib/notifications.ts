import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

// The daily reminder is a locally-scheduled repeating notification. On Android, though,
// requiring expo-notifications *throws at module-eval time* inside Expo Go (remote push
// was pulled from Expo Go in SDK 53), and that throw is surfaced to the dev red-screen
// even when caught — so in that environment we must not load the module at all. We detect
// Expo Go with `appOwnership === 'expo'` (it's `null` in a dev build); note that
// executionEnvironment can't be used here since 'storeClient' covers dev builds too.
// Result: in Expo Go getNotifications() returns null and every call below is a safe no-op;
// in a development build the module loads and the reminder works for real.
type NotificationsModule = typeof import('expo-notifications');

const unavailableInExpoGo = Constants.appOwnership === 'expo' && Platform.OS === 'android';

let cachedModule: NotificationsModule | null | undefined;

function getNotifications(): NotificationsModule | null {
  if (cachedModule === undefined) {
    if (unavailableInExpoGo) {
      cachedModule = null;
    } else {
      try {
        cachedModule = require('expo-notifications') as NotificationsModule;
      } catch {
        cachedModule = null;
      }
    }
  }
  return cachedModule;
}

const REMINDER_KEY = 'snaparound.dailyReminder'; // stores "HH:MM" or is absent when off
const ANDROID_CHANNEL_ID = 'daily-reminder';

/** A saved reminder time, 24h. */
export type ReminderTime = { hour: number; minute: number };

/** Convenient preset times so we don't need a native date-picker module. */
export const REMINDER_PRESETS: ReminderTime[] = [
  { hour: 9, minute: 0 },
  { hour: 13, minute: 0 },
  { hour: 19, minute: 0 },
  { hour: 21, minute: 0 },
];

let initialized = false;

/** Set the foreground presentation behavior + Android channel. Call once at startup. */
export async function initNotifications(): Promise<void> {
  if (initialized) return;
  const Notifications = getNotifications();
  if (!Notifications) return; // Expo Go — nothing to configure.
  initialized = true;

  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
      name: 'Daily reminder',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
}

/** Format a reminder time as a friendly "7:00 PM". */
export function formatReminderTime({ hour, minute }: ReminderTime): string {
  const period = hour < 12 ? 'AM' : 'PM';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12}:${String(minute).padStart(2, '0')} ${period}`;
}

/** The currently-saved reminder time, or null if reminders are off. */
export async function getReminderTime(): Promise<ReminderTime | null> {
  const raw = await AsyncStorage.getItem(REMINDER_KEY);
  if (!raw) return null;
  const [h, m] = raw.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return { hour: h, minute: m };
}

/**
 * Schedule (or reschedule) the daily reminder at the given time. Requests permission
 * if needed, replaces any existing reminder, and persists the choice.
 * Returns `{ ok: false }` with a reason if the user declined permission.
 */
export async function setDailyReminder(
  time: ReminderTime,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const Notifications = getNotifications();
  if (!Notifications) {
    return { ok: false, error: 'Reminders need a development build — they’re not available in Expo Go.' };
  }
  await initNotifications();

  const existing = await Notifications.getPermissionsAsync();
  let granted = existing.granted;
  if (!granted && existing.canAskAgain) {
    const asked = await Notifications.requestPermissionsAsync();
    granted = asked.granted;
  }
  if (!granted) {
    return { ok: false, error: 'Notifications are turned off. Enable them in Settings to get reminders.' };
  }

  // Only one reminder at a time, so clearing all before scheduling is safe.
  await Notifications.cancelAllScheduledNotificationsAsync();
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'SNAPAROUND',
      body: "Today's snap is waiting — keep your streak alive! 🔥",
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: time.hour,
      minute: time.minute,
      channelId: ANDROID_CHANNEL_ID,
    },
  });

  await AsyncStorage.setItem(REMINDER_KEY, `${time.hour}:${time.minute}`);
  return { ok: true };
}

/** Turn the daily reminder off and forget the saved time. */
export async function disableDailyReminder(): Promise<void> {
  const Notifications = getNotifications();
  if (Notifications) await Notifications.cancelAllScheduledNotificationsAsync();
  await AsyncStorage.removeItem(REMINDER_KEY);
}

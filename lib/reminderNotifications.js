import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { formatTime } from "./describeWhen";

export const REMINDER_CHANNEL = "reminders";

const MAX_REMINDERS = 20;
const DAY_BEFORE_HOUR = 18;
const MIN_LEAD_MS = 30 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const REMINDER_ID_SUFFIXES = ["-dayBefore", "-hourBefore"];

Notifications.setNotificationHandler({
    handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
    }),
});

export async function ensureChannel() {
    if (Platform.OS !== "android") {
        return;
    }
    await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL, {
        name: "Reminders",
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
    });
}

export async function getPermissionState() {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) {
        return "granted";
    }
    if (current.status === "denied" && current.canAskAgain === false) {
        return "blocked";
    }
    return "undetermined";
}

export async function requestPermission() {
    await ensureChannel();
    const result = await Notifications.requestPermissionsAsync();
    return Boolean(result.granted);
}

export function buildFireTimes(eventDate, now = new Date()) {
    const dayBefore = new Date(eventDate);
    dayBefore.setDate(dayBefore.getDate() - 1);
    dayBefore.setHours(DAY_BEFORE_HOUR, 0, 0, 0);

    const hourBefore = new Date(eventDate.getTime() - HOUR_MS);

    return [
        { kind: "dayBefore", at: dayBefore },
        { kind: "hourBefore", at: hourBefore },
    ].filter((item) => item.at.getTime() - now.getTime() > MIN_LEAD_MS);
}

async function doReschedule(reminders, t) {
    await ensureChannel();

    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    for (const item of scheduled) {
        if (REMINDER_ID_SUFFIXES.some((suffix) => item.identifier.endsWith(suffix))) {
            await Notifications.cancelScheduledNotificationAsync(item.identifier);
        }
    }

    let count = 0;
    for (const reminder of reminders.slice(0, MAX_REMINDERS)) {
        const eventDate = new Date(reminder.event_at);
        const time = formatTime(eventDate, t);

        for (const item of buildFireTimes(eventDate)) {
            const line =
                item.kind === "dayBefore"
                    ? t("notif.dayBefore", { time })
                    : t("notif.hourBefore", { time });
            const body = reminder.notes ? `${line}. ${reminder.notes}` : line;

            await Notifications.scheduleNotificationAsync({
                identifier: `${reminder.id}${item.kind === "dayBefore" ? "-dayBefore" : "-hourBefore"}`,
                content: { title: reminder.title, body, sound: true },
                trigger: {
                    type: Notifications.SchedulableTriggerInputTypes.DATE,
                    date: item.at,
                    channelId: REMINDER_CHANNEL,
                },
            });
            count += 1;
        }
    }

    console.log(`Scheduled ${count} reminder notifications`);
}

let queue = Promise.resolve();

export function rescheduleReminderNotifications(reminders, t) {
    queue = queue
        .then(() => doReschedule(reminders, t))
        .catch((e) => console.log("Scheduling notifications failed:", e.message));
    return queue;
}

export async function scheduleTestNotification(t) {
    await ensureChannel();
    await Notifications.scheduleNotificationAsync({
        identifier: "test-alert",
        content: { title: t("notif.testTitle"), body: t("notif.testBody"), sound: true },
        trigger: {
            type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
            seconds: 10,
            channelId: REMINDER_CHANNEL,
        },
    });
}
import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { supabase } from "../lib/supabase";
import useRealtimeRefresh from "./useRealtimeRefresh";
import {
    getPermissionState,
    requestPermission,
    rescheduleReminderNotifications,
} from "../lib/reminderNotifications";

export default function useReminderNotifications() {
    const { familyId, role } = useAuth();
    const { t } = useLanguage();
    const enabled = role === "elderly" && Boolean(familyId);

    const [permission, setPermission] = useState("undetermined");
    const [reminders, setReminders] = useState(null);

    const refreshPermission = useCallback(async () => {
        try {
            setPermission(await getPermissionState());
        } catch (e) {
            console.log("Permission check failed:", e.message);
        }
    }, []);

    useEffect(() => {
        if (!enabled) {
            return undefined;
        }

        refreshPermission();
        const subscription = AppState.addEventListener("change", (state) => {
            if (state === "active") {
                refreshPermission();
            }
        });

        return () => {
            subscription.remove();
        };
    }, [enabled, refreshPermission]);

    const load = useCallback(async () => {
        if (!enabled) {
            return;
        }

        const { data, error } = await supabase
            .from("reminders")
            .select("id, title, notes, event_at")
            .eq("family_id", familyId)
            .gte("event_at", new Date().toISOString())
            .order("event_at", { ascending: true })
            .limit(20);

        if (error) {
            console.log("Error loading reminders for alerts:", error.message);
            return;
        }
        setReminders(data);
    }, [enabled, familyId]);

    useEffect(() => {
        load();
    }, [load]);

    useRealtimeRefresh({
        channelName: `reminders-notify-${familyId}`,
        enabled,
        subscriptions: [{ table: "reminders", filter: `family_id=eq.${familyId}` }],
        onChange: load,
    });

    useEffect(() => {
        if (!enabled || permission !== "granted" || reminders === null) {
            return;
        }
        rescheduleReminderNotifications(reminders, t);
    }, [enabled, permission, reminders, t]);

    async function request() {
        try {
            const granted = await requestPermission();
            setPermission(granted ? "granted" : "blocked");
        } catch (e) {
            console.log("Permission request failed:", e.message);
        }
    }

    return { permission, request };
}
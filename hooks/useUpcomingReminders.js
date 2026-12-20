import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase";
import useRealtimeRefresh from "./useRealtimeRefresh";

export default function useUpcomingReminders() {
    const { familyId } = useAuth();
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [failed, setFailed] = useState(false);

    const load = useCallback(async () => {
        if (!familyId) {
            setItems([]);
            setLoading(false);
            return;
        }

        const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
        const { data, error } = await supabase
            .from("reminders")
            .select("id, title, notes, event_at")
            .eq("family_id", familyId)
            .gte("event_at", since)
            .order("event_at", { ascending: true })
            .limit(5);

        if (error) {
            console.log("Error loading reminders:", error.message);
            setFailed(true);
        } else {
            setItems(data);
            setFailed(false);
        }
        setLoading(false);
    }, [familyId]);

    useEffect(() => {
        load();
    }, [load]);

    useRealtimeRefresh({
        channelName: `reminders-${familyId}`,
        enabled: Boolean(familyId),
        subscriptions: [{ table: "reminders", filter: `family_id=eq.${familyId}` }],
        onChange: load,
    });

    return { items, loading, failed, reload: load };
}
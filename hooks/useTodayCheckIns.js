import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase";
import { startOfToday } from "../lib/describeWhen";
import useRealtimeRefresh from "./useRealtimeRefresh";

export default function useTodayCheckIns() {
    const { familyId } = useAuth();
    const [byProfile, setByProfile] = useState({});
    const [loading, setLoading] = useState(true);
    const [failed, setFailed] = useState(false);

    const load = useCallback(async () => {
        if (!familyId) {
            setByProfile({});
            setLoading(false);
            return;
        }

        const { data, error } = await supabase
            .from("check_ins")
            .select("profile_id, checked_in_at")
            .eq("family_id", familyId)
            .gte("checked_in_at", startOfToday().toISOString())
            .order("checked_in_at", { ascending: false });

        if (error) {
            console.log("Error loading check-ins:", error.message);
            setFailed(true);
        } else {
            const latest = {};
            data.forEach((row) => {
                if (!latest[row.profile_id]) {
                    latest[row.profile_id] = row.checked_in_at;
                }
            });
            setByProfile(latest);
            setFailed(false);
        }
        setLoading(false);
    }, [familyId]);

    useEffect(() => {
        load();
    }, [load]);

    useRealtimeRefresh({
        channelName: `checkins-${familyId}`,
        enabled: Boolean(familyId),
        subscriptions: [{ table: "check_ins", filter: `family_id=eq.${familyId}` }],
        onChange: load,
    });

    return { byProfile, loading, failed, reload: load };
}
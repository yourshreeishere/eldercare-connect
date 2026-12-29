import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase";
import useRealtimeRefresh from "./useRealtimeRefresh";

export default function useFamilyMembers(targetRole) {
    const { familyId } = useAuth();
    const [members, setMembers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [failed, setFailed] = useState(false);

    const load = useCallback(async () => {
        if (!familyId) {
            setMembers([]);
            setLoading(false);
            return;
        }

        const { data, error } = await supabase
            .from("profiles")
            .select("id, display_name, phone")
            .eq("family_id", familyId)
            .eq("role", targetRole);

        if (error) {
            console.log("Error loading family members:", error.message);
            setFailed(true);
        } else {
            setMembers(data);
            setFailed(false);
        }
        setLoading(false);
    }, [familyId, targetRole]);

    useEffect(() => {
        load();
    }, [load]);

    useRealtimeRefresh({
        channelName: `members-${targetRole}-${familyId}`,
        enabled: Boolean(familyId),
        subscriptions: [{ table: "profiles", filter: `family_id=eq.${familyId}` }],
        onChange: load,
    });

    return { members, loading, failed, reload: load };
}
import { useCallback, useEffect, useState } from "react";
import { View, Text, StyleSheet } from "react-native";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase";
import ErrorCard from "./ErrorCard";
import useRealtimeRefresh from "../hooks/useRealtimeRefresh";
import { describeWhen } from "../lib/describeWhen";
import { COLORS, FONT, SPACING, RADIUS } from "../constants/theme";

export default function UpcomingReminders() {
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

    if (loading || !familyId) {
        return null;
    }

    if (failed && items.length === 0) {
        return (
            <ErrorCard
                title="Could not load events"
                message="Please check your internet connection."
                onRetry={load}
            />
        );
    }

    if (items.length === 0) {
        return (
            <View style={styles.card}>
                <Text style={styles.label}>Coming up</Text>
                <Text style={styles.empty}>Nothing coming up.</Text>
            </View>
        );
    }

    const next = items[0];
    const rest = items.slice(1);
    const nextWhen = describeWhen(new Date(next.event_at));
    const nextIsToday = nextWhen.startsWith("Today");
    const nextSpoken = `${next.title}. ${nextWhen}.${next.notes ? ` ${next.notes}.` : ""}`;

    return (
        <View style={styles.card}>
            <Text style={styles.label} accessibilityRole="header">
                Coming up
            </Text>

            <View accessible accessibilityLabel={nextSpoken}>
                <Text style={styles.nextTitle}>{next.title}</Text>
                <Text style={[styles.nextWhen, nextIsToday && styles.nextWhenToday]}>{nextWhen}</Text>
                {!!next.notes && <Text style={styles.notes}>{next.notes}</Text>}
            </View>

            {rest.map((item) => {
                const when = describeWhen(new Date(item.event_at));
                return (
                    <View
                        key={item.id}
                        style={styles.restRow}
                        accessible
                        accessibilityLabel={`${item.title}. ${when}.`}
                    >
                        <Text style={styles.restTitle}>{item.title}</Text>
                        <Text style={styles.restWhen}>{when}</Text>
                    </View>
                );
            })}
        </View>
    );
}

const styles = StyleSheet.create({
    card: {
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.lg,
        padding: SPACING.md,
        marginBottom: SPACING.md,
        borderWidth: 2,
        borderColor: COLORS.primary,
    },
    label: { fontSize: FONT.label, fontWeight: "700", color: COLORS.textMuted, marginBottom: SPACING.xs },
    empty: { fontSize: FONT.body, color: COLORS.textMuted },
    nextTitle: { fontSize: FONT.title, fontWeight: "800", color: COLORS.text },
    nextWhen: { fontSize: FONT.heading, fontWeight: "700", color: COLORS.primary, marginTop: SPACING.xs },
    nextWhenToday: { color: COLORS.danger },
    notes: { fontSize: FONT.body, color: COLORS.textMuted, marginTop: SPACING.xs },
    restRow: { marginTop: SPACING.sm, paddingTop: SPACING.sm, borderTopWidth: 1, borderTopColor: COLORS.border },
    restTitle: { fontSize: FONT.body, fontWeight: "700", color: COLORS.text },
    restWhen: { fontSize: FONT.label, color: COLORS.textMuted },
});
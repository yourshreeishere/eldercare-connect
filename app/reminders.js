import { useCallback, useEffect, useState } from "react";
import {
    View,
    Text,
    TextInput,
    StyleSheet,
    ScrollView,
    Alert,
    RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Redirect, useRouter } from "expo-router";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase";
import BigButton from "../components/BigButton";
import DateTimeField from "../components/DateTimeField";
import ErrorCard from "../components/ErrorCard";
import useRealtimeRefresh from "../hooks/useRealtimeRefresh";
import { describeWhen, startOfToday } from "../lib/describeWhen";
import { lightTap, hapticSuccess, hapticError } from "../lib/haptics";
import { COLORS, FONT, SPACING, RADIUS } from "../constants/theme";

function defaultEventTime() {
    const date = new Date();
    date.setDate(date.getDate() + 1);
    date.setHours(9, 0, 0, 0);
    return date;
}

export default function RemindersScreen() {
    const { familyId, role } = useAuth();
    const router = useRouter();

    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState(null);
    const [refreshing, setRefreshing] = useState(false);
    const [title, setTitle] = useState("");
    const [notes, setNotes] = useState("");
    const [when, setWhen] = useState(defaultEventTime());
    const [saving, setSaving] = useState(false);

    const load = useCallback(async () => {
        if (!familyId) {
            setItems([]);
            setLoading(false);
            return;
        }

        const { data, error } = await supabase
            .from("reminders")
            .select("id, title, notes, event_at")
            .eq("family_id", familyId)
            .gte("event_at", startOfToday().toISOString())
            .order("event_at", { ascending: true });

        if (error) {
            console.log("Error loading reminders:", error.message);
            setLoadError("We couldn't load the reminders.");
        } else {
            setItems(data);
            setLoadError(null);
        }
        setLoading(false);
    }, [familyId]);

    useEffect(() => {
        load();
    }, [load]);

    useRealtimeRefresh({
        channelName: `reminders-manage-${familyId}`,
        enabled: Boolean(familyId),
        subscriptions: [{ table: "reminders", filter: `family_id=eq.${familyId}` }],
        onChange: load,
    });

    async function onRefresh() {
        setRefreshing(true);
        await load();
        setRefreshing(false);
    }

    async function addReminder() {
        const cleanTitle = title.trim();

        if (!cleanTitle) {
            Alert.alert("Missing info", "Please enter what the reminder is for.");
            return;
        }
        if (when.getTime() <= Date.now()) {
            Alert.alert("Pick a future time", "The date and time must be in the future.");
            return;
        }

        setSaving(true);
        const { error } = await supabase.from("reminders").insert({
            family_id: familyId,
            title: cleanTitle,
            notes: notes.trim() ? notes.trim() : null,
            event_at: when.toISOString(),
        });
        setSaving(false);

        if (error) {
            console.log("Add reminder failed:", error.message);
            hapticError();
            Alert.alert("Could not save", "That did not save. Please check your connection and try again.");
            return;
        }

        hapticSuccess();
        setTitle("");
        setNotes("");
        setWhen(defaultEventTime());
        load();
    }

    function confirmDelete(item) {
        Alert.alert("Delete reminder?", item.title, [
            { text: "Cancel", style: "cancel" },
            { text: "Delete", style: "destructive", onPress: () => deleteReminder(item) },
        ]);
    }

    async function deleteReminder(item) {
        const { data, error } = await supabase
            .from("reminders")
            .delete()
            .eq("id", item.id)
            .select("id");

        if (error || !data || data.length === 0) {
            console.log("Delete reminder failed:", error ? error.message : "no rows deleted");
            hapticError();
            Alert.alert("Could not delete", "Please try again.");
            return;
        }

        lightTap();
        load();
    }

    function goBack() {
        if (router.canGoBack()) {
            router.back();
        } else {
            router.replace("/caregiver-home");
        }
    }

    if (role !== "caregiver") {
        return <Redirect href="/" />;
    }

    return (
        <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
            <ScrollView
                contentContainerStyle={styles.content}
                keyboardShouldPersistTaps="handled"
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
            >
                <Text style={styles.heading} accessibilityRole="header">
                    Reminders
                </Text>

                <View style={styles.card}>
                    <Text style={styles.sectionTitle}>Add a reminder</Text>

                    <TextInput
                        style={styles.input}
                        placeholder="e.g. Dinner reservation"
                        placeholderTextColor="#6B7280"
                        accessibilityLabel="What is the reminder for"
                        value={title}
                        onChangeText={setTitle}
                    />
                    <TextInput
                        style={styles.input}
                        placeholder="Where, or anything to remember (optional)"
                        placeholderTextColor="#6B7280"
                        accessibilityLabel="Notes"
                        value={notes}
                        onChangeText={setNotes}
                    />

                    <DateTimeField label="When" value={when} onChange={setWhen} />

                    <BigButton
                        label="Save reminder"
                        variant="primary"
                        loading={saving}
                        onPress={addReminder}
                        height={56}
                    />
                </View>

                <Text style={styles.sectionTitle}>Coming up</Text>

                {!!loadError && <ErrorCard message={loadError} onRetry={load} />}

                {loading && !loadError && <Text style={styles.info}>Loading...</Text>}

                {!loading && !loadError && items.length === 0 && (
                    <Text style={styles.info}>No reminders yet.</Text>
                )}

                {items.map((item) => {
                    const whenText = describeWhen(new Date(item.event_at));
                    return (
                        <View key={item.id} style={styles.itemCard}>
                            <View
                                accessible
                                accessibilityLabel={`${item.title}. ${whenText}.${item.notes ? ` ${item.notes}.` : ""}`}
                            >
                                <Text style={styles.itemTitle}>{item.title}</Text>
                                <Text style={styles.itemWhen}>{whenText}</Text>
                                {!!item.notes && <Text style={styles.itemNotes}>{item.notes}</Text>}
                            </View>
                            <BigButton
                                label="Delete"
                                variant="neutral"
                                onPress={() => confirmDelete(item)}
                                height={48}
                                accessibilityLabel={`Delete reminder ${item.title}`}
                            />
                        </View>
                    );
                })}

                <View style={styles.backWrap}>
                    <BigButton label="Back" variant="neutral" onPress={goBack} />
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safe: { flex: 1, backgroundColor: COLORS.background },
    content: { padding: SPACING.md, paddingBottom: SPACING.xl },
    heading: { fontSize: FONT.title, fontWeight: "800", color: COLORS.text, marginBottom: SPACING.md },
    card: { backgroundColor: COLORS.surface, borderRadius: RADIUS.md, padding: SPACING.md, marginBottom: SPACING.lg },
    sectionTitle: { fontSize: FONT.heading, fontWeight: "700", color: COLORS.text, marginBottom: SPACING.sm },
    input: {
        borderWidth: 1,
        borderColor: COLORS.border,
        borderRadius: RADIUS.md,
        paddingHorizontal: SPACING.sm,
        minHeight: 56,
        fontSize: FONT.label,
        marginBottom: SPACING.sm,
        backgroundColor: COLORS.white,
        color: COLORS.text,
    },
    info: { fontSize: FONT.small, color: COLORS.textMuted, marginBottom: SPACING.md },
    itemCard: {
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.md,
        padding: SPACING.md,
        marginBottom: SPACING.sm,
        borderWidth: 1,
        borderColor: COLORS.border,
    },
    itemTitle: { fontSize: FONT.body, fontWeight: "800", color: COLORS.text },
    itemWhen: { fontSize: FONT.label, fontWeight: "700", color: COLORS.primary, marginTop: 4 },
    itemNotes: { fontSize: FONT.small, color: COLORS.textMuted, marginTop: 4, marginBottom: SPACING.sm },
    backWrap: { marginTop: SPACING.lg },
});
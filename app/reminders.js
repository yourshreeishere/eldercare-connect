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
import { useLanguage } from "../context/LanguageContext";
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
    const { t } = useLanguage();
    const router = useRouter();

    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadFailed, setLoadFailed] = useState(false);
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
            setLoadFailed(true);
        } else {
            setItems(data);
            setLoadFailed(false);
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
            Alert.alert(t("auth.missingInfo"), t("reminders.missingTitle"));
            return;
        }
        if (when.getTime() <= Date.now()) {
            Alert.alert(t("reminders.pastTimeTitle"), t("reminders.pastTimeBody"));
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
            Alert.alert(t("common.saveFailedTitle"), t("common.saveFailedBody"));
            return;
        }

        hapticSuccess();
        setTitle("");
        setNotes("");
        setWhen(defaultEventTime());
        load();
    }

    function confirmDelete(item) {
        Alert.alert(t("reminders.deleteTitle"), item.title, [
            { text: t("common.cancel"), style: "cancel" },
            { text: t("common.delete"), style: "destructive", onPress: () => deleteReminder(item) },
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
            Alert.alert(t("common.deleteFailedTitle"), t("common.deleteFailedBody"));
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
                    {t("reminders.title")}
                </Text>

                <View style={styles.card}>
                    <Text style={styles.sectionTitle}>{t("reminders.add")}</Text>

                    <TextInput
                        style={styles.input}
                        placeholder={t("reminders.titlePlaceholder")}
                        placeholderTextColor="#6B7280"
                        accessibilityLabel={t("reminders.titleLabel")}
                        value={title}
                        onChangeText={setTitle}
                    />
                    <TextInput
                        style={styles.input}
                        placeholder={t("reminders.notesPlaceholder")}
                        placeholderTextColor="#6B7280"
                        accessibilityLabel={t("reminders.notesLabel")}
                        value={notes}
                        onChangeText={setNotes}
                    />

                    <DateTimeField label={t("reminders.when")} value={when} onChange={setWhen} />

                    <BigButton
                        label={t("reminders.save")}
                        variant="primary"
                        loading={saving}
                        onPress={addReminder}
                        height={56}
                    />
                </View>

                <Text style={styles.sectionTitle}>{t("reminders.comingUp")}</Text>

                {loadFailed && <ErrorCard message={t("reminders.loadFailed")} onRetry={load} />}

                {loading && !loadFailed && <Text style={styles.info}>{t("common.loading")}</Text>}

                {!loading && !loadFailed && items.length === 0 && (
                    <Text style={styles.info}>{t("reminders.none")}</Text>
                )}

                {items.map((item) => {
                    const whenText = describeWhen(new Date(item.event_at), t);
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
                                label={t("common.delete")}
                                variant="neutral"
                                onPress={() => confirmDelete(item)}
                                height={48}
                                accessibilityLabel={t("reminders.deleteA11y", { title: item.title })}
                            />
                        </View>
                    );
                })}

                <View style={styles.backWrap}>
                    <BigButton label={t("common.back")} variant="neutral" onPress={goBack} />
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
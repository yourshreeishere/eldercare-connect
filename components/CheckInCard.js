import { useState } from "react";
import { View, Text, StyleSheet, Alert } from "react-native";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { supabase } from "../lib/supabase";
import BigButton from "./BigButton";
import ErrorCard from "./ErrorCard";
import useTodayCheckIns from "../hooks/useTodayCheckIns";
import { formatTime } from "../lib/describeWhen";
import { hapticSuccess, hapticError } from "../lib/haptics";
import { COLORS, FONT, SPACING, RADIUS } from "../constants/theme";

export default function CheckInCard() {
    const { profile, familyId } = useAuth();
    const { t } = useLanguage();
    const { byProfile, loading, failed, reload } = useTodayCheckIns();
    const [saving, setSaving] = useState(false);

    async function checkIn() {
        if (saving || !profile || !familyId) {
            return;
        }

        setSaving(true);
        const { error } = await supabase
            .from("check_ins")
            .insert({ family_id: familyId, profile_id: profile.id });
        setSaving(false);

        if (error) {
            console.log("Check-in failed:", error.message);
            hapticError();
            Alert.alert(t("common.saveFailedTitle"), t("common.saveFailedBody"));
            return;
        }

        hapticSuccess();
        reload();
    }

    if (!familyId || !profile || loading) {
        return null;
    }

    const checkedAt = byProfile[profile.id];

    if (failed && !checkedAt) {
        return <ErrorCard message={t("checkin.loadFailed")} onRetry={reload} />;
    }

    if (checkedAt) {
        const doneText = t("checkin.done", { time: formatTime(new Date(checkedAt), t) });
        return (
            <View style={[styles.card, styles.cardDone]} accessible accessibilityLabel={`${t("checkin.title")}. ${doneText}`}>
                <Text style={styles.doneTitle}>{t("checkin.title")}</Text>
                <Text style={styles.doneText}>{doneText}</Text>
            </View>
        );
    }

    return (
        <View style={styles.card}>
            <Text style={styles.title} accessibilityRole="header">
                {t("checkin.title")}
            </Text>
            <Text style={styles.body}>{t("checkin.prompt")}</Text>
            <BigButton label={t("checkin.button")} variant="success" loading={saving} onPress={checkIn} />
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
        borderColor: COLORS.success,
    },
    cardDone: { backgroundColor: COLORS.successLight },
    title: { fontSize: FONT.label, fontWeight: "700", color: COLORS.textMuted, marginBottom: SPACING.xs },
    body: { fontSize: FONT.body, color: COLORS.text, marginBottom: SPACING.sm },
    doneTitle: { fontSize: FONT.label, fontWeight: "700", color: COLORS.success },
    doneText: { fontSize: FONT.heading, fontWeight: "800", color: COLORS.success, marginTop: SPACING.xs },
});
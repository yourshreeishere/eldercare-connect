import { View, Text, StyleSheet } from "react-native";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import ErrorCard from "./ErrorCard";
import { describeWhen, isToday } from "../lib/describeWhen";
import { COLORS, FONT, SPACING, RADIUS } from "../constants/theme";

export default function UpcomingReminders({ items, loading, failed, onRetry }) {
    const { familyId } = useAuth();
    const { t } = useLanguage();

    if (loading || !familyId) {
        return null;
    }

    if (failed && items.length === 0) {
        return (
            <ErrorCard
                title={t("upcoming.loadFailedTitle")}
                message={t("common.checkConnection")}
                onRetry={onRetry}
            />
        );
    }

    if (items.length === 0) {
        return (
            <View style={styles.card}>
                <Text style={styles.label}>{t("upcoming.title")}</Text>
                <Text style={styles.empty}>{t("upcoming.none")}</Text>
            </View>
        );
    }

    const next = items[0];
    const rest = items.slice(1);
    const nextDate = new Date(next.event_at);
    const nextWhen = describeWhen(nextDate, t);
    const nextIsToday = isToday(nextDate);
    const nextSpoken = `${next.title}. ${nextWhen}.${next.notes ? ` ${next.notes}.` : ""}`;

    return (
        <View style={styles.card}>
            <Text style={styles.label} accessibilityRole="header">
                {t("upcoming.title")}
            </Text>

            <View accessible accessibilityLabel={nextSpoken}>
                <Text style={styles.nextTitle}>{next.title}</Text>
                <Text style={[styles.nextWhen, nextIsToday && styles.nextWhenToday]}>{nextWhen}</Text>
                {!!next.notes && <Text style={styles.notes}>{next.notes}</Text>}
            </View>

            {rest.map((item) => {
                const when = describeWhen(new Date(item.event_at), t);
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
import { useEffect, useState } from "react";
import { AppState, View, Text, StyleSheet } from "react-native";
import { useLanguage } from "../context/LanguageContext";
import useFamilyMembers from "../hooks/useFamilyMembers";
import useTodayCheckIns from "../hooks/useTodayCheckIns";
import BigButton from "./BigButton";
import ErrorCard from "./ErrorCard";
import { dial } from "../lib/dial";
import { formatTime } from "../lib/describeWhen";
import { CHECKIN_DEADLINE_HOUR } from "../lib/checkInRules";
import { COLORS, FONT, SPACING, RADIUS } from "../constants/theme";

export default function FamilyStatusCard() {
    const { t } = useLanguage();
    const { members, loading: membersLoading } = useFamilyMembers("elderly");
    const { byProfile, loading: checkInsLoading, failed, reload } = useTodayCheckIns();
    const [now, setNow] = useState(new Date());

    useEffect(() => {
        const timer = setInterval(() => setNow(new Date()), 60000);
        const subscription = AppState.addEventListener("change", (state) => {
            if (state === "active") {
                setNow(new Date());
            }
        });

        return () => {
            clearInterval(timer);
            subscription.remove();
        };
    }, []);

    if (membersLoading || checkInsLoading) {
        return null;
    }

    if (failed && Object.keys(byProfile).length === 0) {
        return <ErrorCard message={t("status.loadFailed")} onRetry={reload} />;
    }

    return (
        <View style={styles.card}>
            <Text style={styles.title} accessibilityRole="header">
                {t("status.title")}
            </Text>

            {members.length === 0 && <Text style={styles.empty}>{t("status.noElderly")}</Text>}

            {members.map((member) => {
                const name = member.display_name || t("status.unnamed");
                const checkedAt = byProfile[member.id];

                let state = "wait";
                let line = t("status.notYet");
                if (checkedAt) {
                    state = "ok";
                    line = t("status.checkedIn", { time: formatTime(new Date(checkedAt), t) });
                } else if (now.getHours() >= CHECKIN_DEADLINE_HOUR) {
                    state = "late";
                    line = t("status.missed");
                }

                return (
                    <View key={member.id} style={[styles.row, state === "ok" && styles.rowOk, state === "late" && styles.rowLate]}>
                        <View accessible accessibilityLabel={`${name}. ${line}.`}>
                            <Text style={styles.name}>{name}</Text>
                            <Text style={[styles.line, state === "ok" && styles.lineOk, state === "late" && styles.lineLate]}>
                                {line}
                            </Text>
                        </View>
                        {!!member.phone && (
                            <BigButton
                                label={t("status.call", { name })}
                                variant="neutral"
                                onPress={() => dial(member.phone, t)}
                                height={48}
                            />
                        )}
                    </View>
                );
            })}
        </View>
    );
}

const styles = StyleSheet.create({
    card: {
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.md,
        padding: SPACING.md,
        marginBottom: SPACING.md,
        borderWidth: 1,
        borderColor: COLORS.border,
    },
    title: { fontSize: FONT.heading, fontWeight: "700", color: COLORS.text, marginBottom: SPACING.sm },
    empty: { fontSize: FONT.small, color: COLORS.textMuted },
    row: {
        backgroundColor: COLORS.white,
        borderRadius: RADIUS.md,
        padding: SPACING.sm,
        marginBottom: SPACING.sm,
        borderLeftWidth: 6,
        borderLeftColor: COLORS.border,
    },
    rowOk: { borderLeftColor: COLORS.success },
    rowLate: { borderLeftColor: COLORS.danger, backgroundColor: COLORS.dangerLight },
    name: { fontSize: FONT.body, fontWeight: "800", color: COLORS.text },
    line: { fontSize: FONT.label, color: COLORS.textMuted, marginBottom: SPACING.xs },
    lineOk: { color: COLORS.success, fontWeight: "700" },
    lineLate: { color: COLORS.danger, fontWeight: "700" },
});
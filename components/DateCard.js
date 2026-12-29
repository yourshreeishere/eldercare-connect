import { useEffect, useState } from "react";
import { AppState, View, Text, StyleSheet } from "react-native";
import { useLanguage } from "../context/LanguageContext";
import { COLORS, FONT, SPACING, RADIUS } from "../constants/theme";

function partOfDay(hours) {
    if (hours >= 4 && hours < 12) {
        return "morning";
    }
    if (hours >= 12 && hours < 16) {
        return "afternoon";
    }
    if (hours >= 16 && hours < 19) {
        return "evening";
    }
    return "night";
}

export default function DateCard() {
    const { t } = useLanguage();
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

    const dateLine = t("date.today", {
        weekday: t(`weekday.${now.getDay()}`),
        day: now.getDate(),
        month: t(`month.${now.getMonth()}`),
        year: now.getFullYear(),
    });
    const partLine = t("date.part", { part: t(`date.part.${partOfDay(now.getHours())}`) });

    return (
        <View style={styles.card} accessible accessibilityLabel={`${dateLine} ${partLine}`}>
            <Text style={styles.date}>{dateLine}</Text>
            <Text style={styles.part}>{partLine}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    card: {
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.lg,
        padding: SPACING.md,
        marginBottom: SPACING.md,
        borderLeftWidth: 6,
        borderLeftColor: COLORS.primary,
    },
    date: { fontSize: FONT.heading, fontWeight: "800", color: COLORS.text },
    part: { fontSize: FONT.body, color: COLORS.textMuted, marginTop: SPACING.xs },
});
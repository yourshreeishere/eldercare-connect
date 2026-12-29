import { View, Text, StyleSheet, Linking, Alert } from "react-native";
import BigButton from "./BigButton";
import { useLanguage } from "../context/LanguageContext";
import { scheduleTestNotification } from "../lib/reminderNotifications";
import { COLORS, FONT, SPACING, RADIUS } from "../constants/theme";

export default function NotificationCard({ permission, onRequest }) {
    const { t } = useLanguage();

    async function sendTest() {
        try {
            await scheduleTestNotification(t);
            Alert.alert(t("notif.cardTitle"), t("notif.testScheduled"));
        } catch (e) {
            console.log("Test notification failed:", e.message);
            Alert.alert(t("common.saveFailedTitle"), e.message);
        }
    }

    return (
        <View style={styles.card}>
            <Text style={styles.title} accessibilityRole="header">
                {t("notif.cardTitle")}
            </Text>

            {permission === "granted" && (
                <View>
                    <Text style={styles.body}>{t("notif.on")}</Text>
                    <BigButton label={t("notif.test")} variant="neutral" onPress={sendTest} height={56} />
                </View>
            )}

            {permission === "blocked" && (
                <View>
                    <Text style={styles.body}>{t("notif.blockedExplain")}</Text>
                    <BigButton
                        label={t("notif.openSettings")}
                        variant="primary"
                        onPress={() => Linking.openSettings()}
                        height={56}
                    />
                </View>
            )}

            {permission === "undetermined" && (
                <View>
                    <Text style={styles.body}>{t("notif.explain")}</Text>
                    <BigButton label={t("notif.turnOn")} variant="primary" onPress={onRequest} height={56} />
                </View>
            )}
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
    title: { fontSize: FONT.label, fontWeight: "700", color: COLORS.textMuted, marginBottom: SPACING.xs },
    body: { fontSize: FONT.body, color: COLORS.text, marginBottom: SPACING.sm },
});
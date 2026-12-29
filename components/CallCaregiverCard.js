import { View, Text, StyleSheet } from "react-native";
import { useLanguage } from "../context/LanguageContext";
import useFamilyMembers from "../hooks/useFamilyMembers";
import BigButton from "./BigButton";
import { dial } from "../lib/dial";
import { COLORS, FONT, SPACING, RADIUS } from "../constants/theme";

export default function CallCaregiverCard() {
    const { t } = useLanguage();
    const { members, loading } = useFamilyMembers("caregiver");

    if (loading || members.length === 0) {
        return null;
    }

    const callable = members.filter((member) => member.phone);

    if (callable.length === 0) {
        return (
            <View style={styles.card}>
                <Text style={styles.body}>{t("call.noPhone")}</Text>
            </View>
        );
    }

    return (
        <View>
            {callable.map((member) => (
                <BigButton
                    key={member.id}
                    label={
                        member.display_name
                            ? t("call.callName", { name: member.display_name })
                            : t("call.callFallback")
                    }
                    variant="primary"
                    onPress={() => dial(member.phone, t)}
                />
            ))}
        </View>
    );
}

const styles = StyleSheet.create({
    card: {
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.md,
        padding: SPACING.md,
        marginBottom: SPACING.md,
    },
    body: { fontSize: FONT.body, color: COLORS.textMuted },
});
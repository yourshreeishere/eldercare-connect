import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { useLanguage, LANGUAGES } from "../context/LanguageContext";
import { COLORS, FONT, SPACING, RADIUS } from "../constants/theme";

export default function LanguagePicker() {
    const { language, setLanguage, t } = useLanguage();

    return (
        <View style={styles.wrap}>
            <Text style={styles.label}>{t("common.language")}</Text>
            <View style={styles.row} accessibilityRole="radiogroup">
                {LANGUAGES.map((item) => {
                    const selected = item.code === language;
                    return (
                        <TouchableOpacity
                            key={item.code}
                            style={[styles.option, selected && styles.optionSelected]}
                            onPress={() => setLanguage(item.code)}
                            accessibilityRole="radio"
                            accessibilityLabel={item.nativeLabel}
                            accessibilityState={{ selected }}
                        >
                            <Text style={[styles.optionText, selected && styles.optionTextSelected]}>
                                {item.nativeLabel}
                            </Text>
                        </TouchableOpacity>
                    );
                })}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    wrap: { marginBottom: SPACING.md },
    label: { fontSize: FONT.small, fontWeight: "600", color: COLORS.textMuted, marginBottom: SPACING.xs },
    row: { flexDirection: "row", gap: SPACING.xs },
    option: {
        flex: 1,
        minHeight: 56,
        borderRadius: RADIUS.md,
        borderWidth: 2,
        borderColor: COLORS.border,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: SPACING.xs,
    },
    optionSelected: { borderColor: COLORS.primary, backgroundColor: "#EFF6FF" },
    optionText: { fontSize: FONT.label, fontWeight: "700", color: COLORS.textMuted },
    optionTextSelected: { color: COLORS.primary },
});
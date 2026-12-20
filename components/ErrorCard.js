import { View, Text, StyleSheet } from "react-native";
import BigButton from "./BigButton";
import { useLanguage } from "../context/LanguageContext";
import { COLORS, FONT, SPACING, RADIUS } from "../constants/theme";

export default function ErrorCard({ title, message, onRetry, retrying = false }) {
  const { t } = useLanguage();

  return (
    <View style={styles.card} accessibilityRole="alert">
      <Text style={styles.title}>{title || t("error.default")}</Text>
      {!!message && <Text style={styles.body}>{message}</Text>}
      {!!onRetry && (
        <BigButton
          label={t("common.tryAgain")}
          variant="primary"
          loading={retrying}
          onPress={onRetry}
          height={56}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.dangerLight,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    borderWidth: 2,
    borderColor: COLORS.danger,
  },
  title: { fontSize: FONT.heading, fontWeight: "700", color: COLORS.danger, marginBottom: SPACING.xs },
  body: { fontSize: FONT.label, color: COLORS.text, marginBottom: SPACING.sm },
});
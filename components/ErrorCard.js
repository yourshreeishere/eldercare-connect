import { View, Text, StyleSheet } from "react-native";
import BigButton from "./BigButton";
import { COLORS, FONT, SPACING, RADIUS } from "../constants/theme";

export default function ErrorCard({
  title = "Something went wrong",
  message,
  onRetry,
  retrying = false,
}) {
  return (
    <View style={styles.card} accessibilityRole="alert">
      <Text style={styles.title}>{title}</Text>
      {!!message && <Text style={styles.body}>{message}</Text>}
      {!!onRetry && (
        <BigButton
          label="Try again"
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
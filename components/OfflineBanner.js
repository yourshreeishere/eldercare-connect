import { View, Text, StyleSheet } from "react-native";
import { COLORS, FONT, SPACING, RADIUS } from "../constants/theme";

export default function OfflineBanner({
  visible,
  message = "You're offline. Changes can't be saved until you reconnect.",
}) {
  if (!visible) {
    return null;
  }

  return (
    <View
      style={styles.banner}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
    >
      <Text style={styles.text}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: COLORS.warningLight,
    borderRadius: RADIUS.md,
    padding: SPACING.sm,
    marginBottom: SPACING.md,
    borderWidth: 2,
    borderColor: COLORS.warning,
  },
  text: { fontSize: FONT.small, color: COLORS.warning, fontWeight: "700" },
});
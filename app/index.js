import { Redirect } from "expo-router";
import { View, ActivityIndicator, StyleSheet } from "react-native";
import { useAuth } from "../context/AuthContext";
import ErrorCard from "../components/ErrorCard";
import { COLORS, SPACING } from "../constants/theme";

export default function Index() {
  const { session, role, loading, profileError, retryProfile } = useAuth();

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  if (!session) {
    return <Redirect href="/login" />;
  }

  if (profileError) {
    return (
      <View style={styles.center}>
        <View style={styles.cardWrap}>
          <ErrorCard
            title="Can't connect"
            message="We couldn't load your account. Check your internet connection and try again."
            onRetry={retryProfile}
          />
        </View>
      </View>
    );
  }

  if (role === "caregiver") {
    return <Redirect href="/caregiver-home" />;
  }

  if (role === "elderly") {
    return <Redirect href="/elderly-home" />;
  }

  return <Redirect href="/login" />;
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: COLORS.background,
  },
  cardWrap: { width: "100%", padding: SPACING.md },
});
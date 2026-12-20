import { useState } from "react";
import {
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Link } from "expo-router";
import { supabase } from "../lib/supabase";
import LanguagePicker from "../components/LanguagePicker";
import { useLanguage } from "../context/LanguageContext";
import { COLORS, FONT, SPACING, RADIUS } from "../constants/theme";

export default function LoginScreen() {
  const { t } = useLanguage();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleLogin() {
    if (submitting) {
      return;
    }

    if (!email.trim() || !password) {
      Alert.alert(t("auth.missingInfo"), t("auth.enterEmailPassword"));
      return;
    }

    setSubmitting(true);

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password: password,
    });

    setSubmitting(false);

    if (error) {
      Alert.alert(t("auth.loginFailed"), error.message);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <LanguagePicker />

        <Text style={styles.heading} accessibilityRole="header">
          {t("auth.welcomeBack")}
        </Text>

        <TextInput
          style={styles.input}
          placeholder={t("auth.email")}
          placeholderTextColor="#6B7280"
          accessibilityLabel={t("auth.email")}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />

        <TextInput
          style={styles.input}
          placeholder={t("auth.password")}
          placeholderTextColor="#6B7280"
          accessibilityLabel={t("auth.password")}
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry
          value={password}
          onChangeText={setPassword}
          onSubmitEditing={handleLogin}
        />

        <TouchableOpacity
          style={styles.submitButton}
          onPress={handleLogin}
          disabled={submitting}
          accessibilityRole="button"
        >
          {submitting ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <Text style={styles.submitButtonText}>{t("auth.login")}</Text>
          )}
        </TouchableOpacity>

        <Link href="/signup" style={styles.linkText}>
          {t("auth.noAccount")}
        </Link>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  container: { flexGrow: 1, justifyContent: "center", padding: SPACING.md },
  heading: { fontSize: FONT.title, fontWeight: "800", color: COLORS.text, marginBottom: SPACING.lg, textAlign: "center" },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.sm,
    minHeight: 56,
    fontSize: FONT.label,
    marginBottom: SPACING.sm,
    color: COLORS.text,
    backgroundColor: COLORS.white,
  },
  submitButton: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.md,
    minHeight: 60,
    alignItems: "center",
    justifyContent: "center",
    marginTop: SPACING.xs,
  },
  submitButtonText: { color: COLORS.white, fontSize: FONT.body, fontWeight: "bold" },
  linkText: { marginTop: SPACING.md, textAlign: "center", color: COLORS.primary, fontSize: FONT.label, fontWeight: "600", paddingVertical: SPACING.sm },
});
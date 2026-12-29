import { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, Link } from "expo-router";
import { supabase } from "../lib/supabase";
import LanguagePicker from "../components/LanguagePicker";
import { useLanguage } from "../context/LanguageContext";
import { nameError, phoneError } from "../lib/profileFields";
import { COLORS, FONT, SPACING, RADIUS } from "../constants/theme";

export default function SignupScreen() {
  const { t } = useLanguage();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [phone, setPhone] = useState("");
  const [selectedRole, setSelectedRole] = useState(null);
  const [familyCode, setFamilyCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const router = useRouter();

  async function handleSignup() {
    if (submitting) {
      return;
    }

    const cleanEmail = email.trim();
    const cleanCode = familyCode.replace(/\s/g, "");

    if (!cleanEmail || !password) {
      Alert.alert(t("auth.missingInfo"), t("auth.enterEmailPassword"));
      return;
    }
    if (!selectedRole) {
      Alert.alert(t("auth.missingInfo"), t("auth.selectRole"));
      return;
    }
    if (selectedRole === "elderly" && !cleanCode) {
      Alert.alert(t("auth.missingInfo"), t("auth.enterFamilyCode"));
      return;
    }

    const problem = nameError(displayName) || phoneError(phone);
    if (problem) {
      Alert.alert(t("profile.invalidTitle"), t(problem));
      return;
    }

    setSubmitting(true);

    if (selectedRole === "elderly") {
      const { data: isValid, error: checkError } = await supabase.rpc("family_code_is_valid", {
        code: cleanCode,
      });

      if (checkError) {
        setSubmitting(false);
        Alert.alert(t("auth.checkCodeFailedTitle"), t("auth.checkCodeFailedBody"));
        return;
      }
      if (!isValid) {
        setSubmitting(false);
        Alert.alert(t("auth.invalidCodeTitle"), t("auth.invalidCodeBody"));
        return;
      }
    }

    const { error } = await supabase.auth.signUp({
      email: cleanEmail,
      password: password,
      options: {
        data: {
          role: selectedRole,
          family_code: selectedRole === "elderly" ? cleanCode : null,
          display_name: displayName.trim() ? displayName.trim() : null,
          phone: phone.trim() ? phone.trim() : null,
        },
      },
    });

    setSubmitting(false);

    if (error) {
      Alert.alert(t("auth.signupFailed"), error.message);
      return;
    }

    Alert.alert(t("auth.successTitle"), t("auth.successBody"));
    router.replace("/login");
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <LanguagePicker />

        <Text style={styles.heading} accessibilityRole="header">
          {t("auth.createAccount")}
        </Text>

        <Text style={styles.label}>{t("auth.iAmA")}</Text>
        <View style={styles.roleRow} accessibilityRole="radiogroup">
          <TouchableOpacity
            style={[styles.roleButton, selectedRole === "caregiver" && styles.roleButtonSelected]}
            onPress={() => setSelectedRole("caregiver")}
            accessibilityRole="radio"
            accessibilityState={{ selected: selectedRole === "caregiver" }}
          >
            <Text style={[styles.roleButtonText, selectedRole === "caregiver" && styles.roleButtonTextSelected]}>
              {t("auth.caregiver")}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.roleButton, selectedRole === "elderly" && styles.roleButtonSelected]}
            onPress={() => setSelectedRole("elderly")}
            accessibilityRole="radio"
            accessibilityState={{ selected: selectedRole === "elderly" }}
          >
            <Text style={[styles.roleButtonText, selectedRole === "elderly" && styles.roleButtonTextSelected]}>
              {t("auth.elderlyUser")}
            </Text>
          </TouchableOpacity>
        </View>

        {selectedRole === "elderly" && (
          <TextInput
            style={styles.input}
            placeholder={t("auth.familyCodePlaceholder")}
            placeholderTextColor="#6B7280"
            accessibilityLabel={t("auth.familyCodePlaceholder")}
            autoCapitalize="none"
            autoCorrect={false}
            value={familyCode}
            onChangeText={setFamilyCode}
          />
        )}

        <TextInput
          style={styles.input}
          placeholder={t("profile.nameLabel")}
          placeholderTextColor="#6B7280"
          accessibilityLabel={t("profile.nameLabel")}
          value={displayName}
          onChangeText={setDisplayName}
        />

        <TextInput
          style={styles.input}
          placeholder={t("profile.phoneLabel")}
          placeholderTextColor="#6B7280"
          accessibilityLabel={t("profile.phoneLabel")}
          keyboardType="phone-pad"
          value={phone}
          onChangeText={setPhone}
        />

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
          onSubmitEditing={handleSignup}
        />

        <TouchableOpacity
          style={styles.submitButton}
          onPress={handleSignup}
          disabled={submitting}
          accessibilityRole="button"
        >
          {submitting ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <Text style={styles.submitButtonText}>{t("auth.signUp")}</Text>
          )}
        </TouchableOpacity>

        <Link href="/login" style={styles.linkText}>
          {t("auth.haveAccount")}
        </Link>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  container: { flexGrow: 1, justifyContent: "center", padding: SPACING.md },
  heading: { fontSize: FONT.title, fontWeight: "800", color: COLORS.text, marginBottom: SPACING.lg, textAlign: "center" },
  label: { fontSize: FONT.label, fontWeight: "600", color: COLORS.text, marginBottom: SPACING.xs },
  roleRow: { flexDirection: "row", marginBottom: SPACING.md, gap: SPACING.sm },
  roleButton: {
    flex: 1,
    minHeight: 56,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.md,
    borderWidth: 2,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  roleButtonSelected: { borderColor: COLORS.primary, backgroundColor: "#EFF6FF" },
  roleButtonText: { fontSize: FONT.label, fontWeight: "700", color: COLORS.textMuted, textAlign: "center" },
  roleButtonTextSelected: { color: COLORS.primary },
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
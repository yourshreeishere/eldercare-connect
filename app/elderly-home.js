import { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import * as Speech from "expo-speech";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { supabase } from "../lib/supabase";
import BigButton from "../components/BigButton";
import LanguagePicker from "../components/LanguagePicker";
import UpcomingReminders from "../components/UpcomingReminders";
import DateCard from "../components/DateCard";
import NotificationCard from "../components/NotificationCard";
import useReminderNotifications from "../hooks/useReminderNotifications";
import CheckInCard from "../components/CheckInCard";
import CallCaregiverCard from "../components/CallCaregiverCard";
import ProfileCard from "../components/ProfileCard";
import useRealtimeRefresh from "../hooks/useRealtimeRefresh";
import useUpcomingReminders from "../hooks/useUpcomingReminders";
import { describeWhen } from "../lib/describeWhen";
import { hapticSuccess, hapticWarning, hapticError } from "../lib/haptics";
import { COLORS, FONT, SPACING, RADIUS, TAP } from "../constants/theme";

export default function ElderlyHome() {
  const { familyId, profile, signOut, refreshProfile } = useAuth();
  const { t, locale } = useLanguage();
  const router = useRouter();
  const upcoming = useUpcomingReminders();
  const notifications = useReminderNotifications();

  const [meds, setMeds] = useState([]);
  const [loadingMeds, setLoadingMeds] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);
  const [sosBusy, setSosBusy] = useState(false);

  const profileId = profile ? profile.id : null;

  const loadMeds = useCallback(async () => {
    if (!familyId) {
      setMeds([]);
      setLoadingMeds(false);
      return;
    }

    const { data, error } = await supabase
      .from("medication_logs")
      .select("id, med_name, status, updated_at")
      .eq("family_id", familyId)
      .order("updated_at", { ascending: true });

    if (error) {
      console.log("Error loading meds:", error.message);
      setMeds([]);
    } else {
      setMeds(data);
    }
    setLoadingMeds(false);
  }, [familyId]);

  useEffect(() => {
    loadMeds();
  }, [loadMeds]);

  useEffect(() => {
    return () => {
      Speech.stop();
    };
  }, []);

  useRealtimeRefresh({
    channelName: `elderly-${profileId}`,
    enabled: Boolean(familyId && profileId),
    subscriptions: [
      { table: "medication_logs", filter: `family_id=eq.${familyId}` },
      { table: "profiles", filter: `id=eq.${profileId}` },
    ],
    onChange: async () => {
      await refreshProfile();
      await loadMeds();
    },
  });

  async function onRefresh() {
    setRefreshing(true);
    await refreshProfile();
    await loadMeds();
    await upcoming.reload();
    setRefreshing(false);
  }

  function readToMe() {
    const pending = meds.filter((m) => m.status !== "taken");
    let message = `${t("elderly.speakHello")} `;

    if (meds.length === 0) {
      message += t("elderly.speakNoMeds");
    } else if (pending.length === 0) {
      message += t("elderly.speakAllDone");
    } else {
      const countText =
        pending.length === 1
          ? t("elderly.speakOneMed")
          : t("elderly.speakManyMeds", { count: pending.length });
      message += `${countText} ${pending.map((m) => m.med_name).join(", ")}.`;
    }

    if (upcoming.items.length > 0) {
      const next = upcoming.items[0];
      message += ` ${t("elderly.speakNextEvent", {
        title: next.title,
        when: describeWhen(new Date(next.event_at), t),
      })}`;
    }

    Speech.stop();
    Speech.speak(message, { language: locale, rate: 0.85 });
  }

  async function markTaken(medId) {
    setUpdatingId(medId);

    const { data, error } = await supabase
      .from("medication_logs")
      .update({ status: "taken", updated_at: new Date().toISOString() })
      .eq("id", medId)
      .select("id");

    setUpdatingId(null);

    if (error || !data || data.length === 0) {
      hapticError();
      Alert.alert(t("elderly.saveFailedTitle"), t("elderly.saveFailedBody"));
      return;
    }

    hapticSuccess();
    loadMeds();
  }

  function triggerSOS() {
    hapticWarning();
    Alert.alert(t("elderly.sosConfirmTitle"), t("elderly.sosConfirmBody"), [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("elderly.sosConfirmYes"), style: "destructive", onPress: sendSOS },
    ]);
  }

  async function sendSOS() {
    if (!profile) {
      return;
    }

    setSosBusy(true);
    const { data, error } = await supabase
      .from("profiles")
      .update({ is_emergency: true })
      .eq("id", profile.id)
      .select("id");
    setSosBusy(false);

    if (error || !data || data.length === 0) {
      hapticError();
      Alert.alert(t("elderly.sosFailedTitle"), t("elderly.sosFailedBody"));
      return;
    }

    hapticSuccess();
    await refreshProfile();
    Alert.alert(t("elderly.sosSentTitle"), t("elderly.sosSentBody"));
  }

  async function cancelSOS() {
    if (!profile) {
      return;
    }

    setSosBusy(true);
    const { data, error } = await supabase
      .from("profiles")
      .update({ is_emergency: false })
      .eq("id", profile.id)
      .select("id");
    setSosBusy(false);

    if (error || !data || data.length === 0) {
      hapticError();
      Alert.alert(t("elderly.cancelFailedTitle"), t("elderly.cancelFailedBody"));
      return;
    }

    await refreshProfile();
  }

  const emergencyActive = profile ? profile.is_emergency : false;

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <Text style={styles.greeting} accessibilityRole="header">
          <Text style={styles.greeting} accessibilityRole="header">
            {profile && profile.display_name
              ? t("elderly.helloName", { name: profile.display_name })
              : t("elderly.hello")}
          </Text>
        </Text>
        <Text style={styles.subGreeting}>{t("elderly.subGreeting")}</Text>
        <DateCard />
        <CheckInCard />

        <BigButton label={t("elderly.readToMe")} variant="primary" onPress={readToMe} />

        <UpcomingReminders
          items={upcoming.items}
          loading={upcoming.loading}
          failed={upcoming.failed}
          onRetry={upcoming.reload}
        />

        <NotificationCard
          permission={notifications.permission}
          onRequest={notifications.request}
        />

        <BigButton
          label={t("elderly.myFamily")}
          variant="primary"
          onPress={() => router.push("/my-family")}
        />

        <CallCaregiverCard />

        {emergencyActive && (
          <View style={styles.emergencyBanner}>
            <Text style={styles.emergencyBannerText}>{t("elderly.emergencyActive")}</Text>
          </View>
        )}

        {loadingMeds && <Text style={styles.infoText}>{t("elderly.loadingMeds")}</Text>}

        {!loadingMeds && !familyId && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t("elderly.notConnectedTitle")}</Text>
            <Text style={styles.cardBody}>{t("elderly.notConnectedBody")}</Text>
          </View>
        )}

        {!loadingMeds && familyId && meds.length === 0 && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t("elderly.noMedsTitle")}</Text>
            <Text style={styles.cardBody}>{t("elderly.noMedsBody")}</Text>
          </View>
        )}

        {meds.map((med) => {
          const taken = med.status === "taken";
          return (
            <View key={med.id} style={styles.medCard}>
              <Text style={styles.medName}>{med.med_name}</Text>
              <View style={[styles.statusPill, taken ? styles.statusPillTaken : styles.statusPillPending]}>
                <Text style={[styles.statusPillText, taken ? styles.statusTextTaken : styles.statusTextPending]}>
                  {taken ? t("elderly.taken") : t("elderly.notTakenYet")}
                </Text>
              </View>

              {!taken && (
                <BigButton
                  label={t("elderly.iTookThis")}
                  variant="success"
                  loading={updatingId === med.id}
                  onPress={() => markTaken(med.id)}
                />
              )}
            </View>
          );
        })}

        <View style={styles.sosSection}>
          {emergencyActive ? (
            <BigButton
              label={t("elderly.cancelEmergency")}
              variant="neutral"
              loading={sosBusy}
              onPress={cancelSOS}
              height={TAP.minHeight}
            />
          ) : (
            <BigButton
              label={t("elderly.emergencyButton")}
              variant="danger"
              loading={sosBusy}
              onPress={triggerSOS}
              height={TAP.sosHeight}
            />
          )}
        </View>
        <ProfileCard />
        <View style={styles.languageSection}>
          <LanguagePicker />
        </View>

        <View style={styles.signOutSection}>
          <BigButton label={t("common.signOut")} variant="neutral" onPress={signOut} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: SPACING.md, paddingBottom: SPACING.xl },
  greeting: { fontSize: FONT.huge, fontWeight: "800", color: COLORS.text },
  subGreeting: { fontSize: FONT.body, color: COLORS.textMuted, marginTop: SPACING.xs, marginBottom: SPACING.md },
  emergencyBanner: { backgroundColor: COLORS.dangerLight, borderRadius: RADIUS.md, padding: SPACING.md, marginBottom: SPACING.md, borderWidth: 2, borderColor: COLORS.danger },
  emergencyBannerText: { fontSize: FONT.label, color: COLORS.danger, fontWeight: "700" },
  infoText: { fontSize: FONT.body, color: COLORS.textMuted, marginBottom: SPACING.md },
  card: { backgroundColor: COLORS.surface, borderRadius: RADIUS.md, padding: SPACING.md, marginBottom: SPACING.md },
  cardTitle: { fontSize: FONT.heading, fontWeight: "700", color: COLORS.text, marginBottom: SPACING.xs },
  cardBody: { fontSize: FONT.body, color: COLORS.textMuted },
  medCard: { backgroundColor: COLORS.surface, borderRadius: RADIUS.lg, padding: SPACING.md, marginBottom: SPACING.md, borderWidth: 1, borderColor: COLORS.border },
  medName: { fontSize: FONT.title, fontWeight: "800", color: COLORS.text, marginBottom: SPACING.sm },
  statusPill: { alignSelf: "flex-start", paddingHorizontal: SPACING.sm, paddingVertical: SPACING.xs, borderRadius: RADIUS.md, marginBottom: SPACING.md },
  statusPillTaken: { backgroundColor: COLORS.successLight },
  statusPillPending: { backgroundColor: COLORS.warningLight },
  statusPillText: { fontSize: FONT.label, fontWeight: "700" },
  statusTextTaken: { color: COLORS.success },
  statusTextPending: { color: COLORS.warning },
  sosSection: { marginTop: SPACING.lg },
  languageSection: { marginTop: SPACING.lg },
  signOutSection: { marginTop: SPACING.md },
});
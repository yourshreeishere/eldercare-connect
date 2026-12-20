import { useCallback, useEffect, useState } from "react";
import { View, Text, Image, StyleSheet, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import * as Speech from "expo-speech";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { supabase } from "../lib/supabase";
import { attachPhotoUrls } from "../lib/memoryPhotos";
import BigButton from "../components/BigButton";
import ErrorCard from "../components/ErrorCard";
import useRealtimeRefresh from "../hooks/useRealtimeRefresh";
import { lightTap } from "../lib/haptics";
import { COLORS, FONT, SPACING, RADIUS } from "../constants/theme";

export default function MyFamilyScreen() {
    const { familyId } = useAuth();
    const { t, locale } = useLanguage();
    const router = useRouter();

    const [people, setPeople] = useState([]);
    const [loading, setLoading] = useState(true);
    const [failed, setFailed] = useState(false);
    const [index, setIndex] = useState(0);

    const load = useCallback(async () => {
        if (!familyId) {
            setPeople([]);
            setLoading(false);
            return;
        }

        const { data, error } = await supabase
            .from("memories")
            .select("id, person_name, relationship, photo_path")
            .eq("family_id", familyId)
            .order("created_at", { ascending: true });

        if (error) {
            console.log("Error loading memories:", error.message);
            setFailed(true);
        } else {
            const withUrls = await attachPhotoUrls(data);
            setPeople(withUrls);
            setIndex((current) => Math.min(current, Math.max(withUrls.length - 1, 0)));
            setFailed(false);
        }
        setLoading(false);
    }, [familyId]);

    useEffect(() => {
        load();
    }, [load]);

    useRealtimeRefresh({
        channelName: `memories-view-${familyId}`,
        enabled: Boolean(familyId),
        subscriptions: [{ table: "memories", filter: `family_id=eq.${familyId}` }],
        onChange: load,
    });

    const current = people.length > 0 ? people[index] : null;
    const currentId = current ? current.id : null;

    function speak(person) {
        Speech.stop();
        Speech.speak(
            t("memory.speakPerson", { name: person.person_name, relationship: person.relationship }),
            { language: locale, rate: 0.85 }
        );
    }

    useEffect(() => {
        if (current) {
            speak(current);
        }
        return () => {
            Speech.stop();
        };
    }, [currentId]);

    function showNext() {
        lightTap();
        setIndex((i) => (i + 1) % people.length);
    }

    function showPrevious() {
        lightTap();
        setIndex((i) => (i - 1 + people.length) % people.length);
    }

    function goBack() {
        Speech.stop();
        if (router.canGoBack()) {
            router.back();
        } else {
            router.replace("/");
        }
    }

    return (
        <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
            <ScrollView contentContainerStyle={styles.content}>
                <Text style={styles.heading} accessibilityRole="header">
                    {t("elderly.myFamily")}
                </Text>

                {loading && <Text style={styles.info}>{t("common.loading")}</Text>}

                {failed && !current && (
                    <ErrorCard
                        title={t("memory.loadFailedTitle")}
                        message={t("common.checkConnection")}
                        onRetry={load}
                    />
                )}

                {!loading && !failed && !familyId && (
                    <Text style={styles.info}>{t("elderly.notConnectedBody")}</Text>
                )}

                {!loading && !failed && familyId && people.length === 0 && (
                    <Text style={styles.info}>{t("memory.empty")}</Text>
                )}

                {current && (
                    <View>
                        {current.photoUrl ? (
                            <Image
                                source={{ uri: current.photoUrl }}
                                style={styles.photo}
                                resizeMode="cover"
                                accessibilityLabel={t("memory.photoOf", { name: current.person_name })}
                            />
                        ) : (
                            <View style={[styles.photo, styles.photoMissing]}>
                                <Text style={styles.photoMissingText}>{t("memory.photoMissing")}</Text>
                            </View>
                        )}

                        <Text style={styles.name}>{current.person_name}</Text>
                        <Text style={styles.relationship}>
                            {t("memory.yourRelationship", { relationship: current.relationship })}
                        </Text>

                        <BigButton label={t("memory.hearAgain")} variant="primary" onPress={() => speak(current)} />

                        {people.length > 1 && (
                            <View>
                                <Text style={styles.counter}>
                                    {t("memory.counter", { current: index + 1, total: people.length })}
                                </Text>
                                <BigButton label={t("memory.next")} variant="success" onPress={showNext} />
                                <BigButton label={t("memory.previous")} variant="neutral" onPress={showPrevious} />
                            </View>
                        )}
                    </View>
                )}

                <View style={styles.backWrap}>
                    <BigButton label={t("common.back")} variant="neutral" onPress={goBack} />
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safe: { flex: 1, backgroundColor: COLORS.background },
    content: { padding: SPACING.md, paddingBottom: SPACING.xl },
    heading: { fontSize: FONT.title, fontWeight: "800", color: COLORS.text, marginBottom: SPACING.md },
    info: { fontSize: FONT.body, color: COLORS.textMuted, marginBottom: SPACING.md },
    photo: {
        width: "100%",
        aspectRatio: 4 / 5,
        borderRadius: RADIUS.lg,
        backgroundColor: COLORS.surface,
        marginBottom: SPACING.md,
    },
    photoMissing: { alignItems: "center", justifyContent: "center" },
    photoMissingText: { fontSize: FONT.body, color: COLORS.textMuted },
    name: { fontSize: FONT.huge, fontWeight: "800", color: COLORS.text },
    relationship: { fontSize: FONT.heading, color: COLORS.primary, fontWeight: "700", marginBottom: SPACING.md },
    counter: { fontSize: FONT.label, color: COLORS.textMuted, textAlign: "center", marginVertical: SPACING.sm },
    backWrap: { marginTop: SPACING.lg },
});
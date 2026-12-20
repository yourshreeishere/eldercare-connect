import { useCallback, useEffect, useState } from "react";
import {
    View,
    Text,
    TextInput,
    Image,
    StyleSheet,
    ScrollView,
    Alert,
    RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Redirect, useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { supabase } from "../lib/supabase";
import { attachPhotoUrls, MEMORY_BUCKET } from "../lib/memoryPhotos";
import BigButton from "../components/BigButton";
import ErrorCard from "../components/ErrorCard";
import useRealtimeRefresh from "../hooks/useRealtimeRefresh";
import { lightTap, hapticSuccess, hapticError } from "../lib/haptics";
import { COLORS, FONT, SPACING, RADIUS } from "../constants/theme";

function extensionFor(contentType) {
    if (contentType === "image/png") {
        return "png";
    }
    if (contentType === "image/webp") {
        return "webp";
    }
    return "jpg";
}

export default function ManageMemoriesScreen() {
    const { familyId, role } = useAuth();
    const { t } = useLanguage();
    const router = useRouter();

    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadFailed, setLoadFailed] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [name, setName] = useState("");
    const [relationship, setRelationship] = useState("");
    const [photo, setPhoto] = useState(null);
    const [saving, setSaving] = useState(false);

    const load = useCallback(async () => {
        if (!familyId) {
            setItems([]);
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
            setLoadFailed(true);
        } else {
            setItems(await attachPhotoUrls(data));
            setLoadFailed(false);
        }
        setLoading(false);
    }, [familyId]);

    useEffect(() => {
        load();
    }, [load]);

    useRealtimeRefresh({
        channelName: `memories-manage-${familyId}`,
        enabled: Boolean(familyId),
        subscriptions: [{ table: "memories", filter: `family_id=eq.${familyId}` }],
        onChange: load,
    });

    async function onRefresh() {
        setRefreshing(true);
        await load();
        setRefreshing(false);
    }

    async function pickPhoto() {
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ["images"],
            allowsEditing: true,
            aspect: [4, 5],
            quality: 0.5,
        });

        if (result.canceled || !result.assets || result.assets.length === 0) {
            return;
        }

        const asset = result.assets[0];
        setPhoto({ uri: asset.uri, mimeType: asset.mimeType || "image/jpeg" });
    }

    async function saveMemory() {
        const cleanName = name.trim();
        const cleanRelationship = relationship.trim();

        if (!cleanName || !cleanRelationship) {
            Alert.alert(t("auth.missingInfo"), t("memory.missingFields"));
            return;
        }
        if (!photo) {
            Alert.alert(t("memory.missingPhotoTitle"), t("memory.missingPhoto"));
            return;
        }

        setSaving(true);

        const contentType = photo.mimeType;
        const path = `${familyId}/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${extensionFor(contentType)}`;

        try {
            const response = await fetch(photo.uri);
            const bytes = await response.arrayBuffer();

            const { error: uploadError } = await supabase.storage
                .from(MEMORY_BUCKET)
                .upload(path, bytes, { contentType });
            if (uploadError) {
                throw uploadError;
            }

            const { error: insertError } = await supabase.from("memories").insert({
                family_id: familyId,
                person_name: cleanName,
                relationship: cleanRelationship,
                photo_path: path,
            });
            if (insertError) {
                await supabase.storage.from(MEMORY_BUCKET).remove([path]);
                throw insertError;
            }
        } catch (e) {
            console.log("Save memory failed:", e.message);
            hapticError();
            setSaving(false);
            Alert.alert(t("common.saveFailedTitle"), t("common.saveFailedBody"));
            return;
        }

        setSaving(false);
        hapticSuccess();
        setName("");
        setRelationship("");
        setPhoto(null);
        load();
    }

    function confirmDelete(item) {
        Alert.alert(t("memory.deleteTitle"), item.person_name, [
            { text: t("common.cancel"), style: "cancel" },
            { text: t("common.delete"), style: "destructive", onPress: () => deleteMemory(item) },
        ]);
    }

    async function deleteMemory(item) {
        const { data, error } = await supabase
            .from("memories")
            .delete()
            .eq("id", item.id)
            .select("id");

        if (error || !data || data.length === 0) {
            console.log("Delete memory failed:", error ? error.message : "no rows deleted");
            hapticError();
            Alert.alert(t("common.deleteFailedTitle"), t("common.deleteFailedBody"));
            return;
        }

        await supabase.storage.from(MEMORY_BUCKET).remove([item.photo_path]);
        lightTap();
        load();
    }

    function goBack() {
        if (router.canGoBack()) {
            router.back();
        } else {
            router.replace("/caregiver-home");
        }
    }

    if (role !== "caregiver") {
        return <Redirect href="/" />;
    }

    return (
        <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
            <ScrollView
                contentContainerStyle={styles.content}
                keyboardShouldPersistTaps="handled"
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
            >
                <Text style={styles.heading} accessibilityRole="header">
                    {t("memory.manageTitle")}
                </Text>

                <View style={styles.card}>
                    <Text style={styles.sectionTitle}>{t("memory.addPerson")}</Text>

                    {photo ? (
                        <Image source={{ uri: photo.uri }} style={styles.preview} resizeMode="cover" />
                    ) : null}

                    <BigButton
                        label={photo ? t("memory.changePhoto") : t("memory.choosePhoto")}
                        variant="neutral"
                        onPress={pickPhoto}
                        height={56}
                    />

                    <TextInput
                        style={styles.input}
                        placeholder={t("memory.namePlaceholder")}
                        placeholderTextColor="#6B7280"
                        accessibilityLabel={t("memory.nameLabel")}
                        value={name}
                        onChangeText={setName}
                    />
                    <TextInput
                        style={styles.input}
                        placeholder={t("memory.relationshipPlaceholder")}
                        placeholderTextColor="#6B7280"
                        accessibilityLabel={t("memory.relationshipLabel")}
                        value={relationship}
                        onChangeText={setRelationship}
                    />
                    <Text style={styles.hint}>{t("memory.spokenHint")}</Text>

                    <BigButton
                        label={t("memory.savePerson")}
                        variant="primary"
                        loading={saving}
                        onPress={saveMemory}
                        height={56}
                    />
                </View>

                <Text style={styles.sectionTitle}>{t("memory.familyPhotos")}</Text>

                {loadFailed && <ErrorCard message={t("memory.loadFailed")} onRetry={load} />}

                {loading && !loadFailed && <Text style={styles.info}>{t("common.loading")}</Text>}

                {!loading && !loadFailed && items.length === 0 && (
                    <Text style={styles.info}>{t("memory.noPhotos")}</Text>
                )}

                {items.map((item) => (
                    <View key={item.id} style={styles.itemCard}>
                        <View style={styles.itemRow}>
                            {item.photoUrl ? (
                                <Image source={{ uri: item.photoUrl }} style={styles.thumb} resizeMode="cover" />
                            ) : (
                                <View style={[styles.thumb, styles.thumbMissing]} />
                            )}
                            <View style={styles.itemText}>
                                <Text style={styles.itemName}>{item.person_name}</Text>
                                <Text style={styles.itemRelationship}>{item.relationship}</Text>
                            </View>
                        </View>
                        <BigButton
                            label={t("common.delete")}
                            variant="neutral"
                            onPress={() => confirmDelete(item)}
                            height={48}
                        />
                    </View>
                ))}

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
    card: { backgroundColor: COLORS.surface, borderRadius: RADIUS.md, padding: SPACING.md, marginBottom: SPACING.lg },
    sectionTitle: { fontSize: FONT.heading, fontWeight: "700", color: COLORS.text, marginBottom: SPACING.sm },
    preview: { width: "100%", aspectRatio: 4 / 5, borderRadius: RADIUS.md, marginBottom: SPACING.sm, backgroundColor: COLORS.border },
    input: {
        borderWidth: 1,
        borderColor: COLORS.border,
        borderRadius: RADIUS.md,
        paddingHorizontal: SPACING.sm,
        minHeight: 56,
        fontSize: FONT.label,
        marginBottom: SPACING.sm,
        backgroundColor: COLORS.white,
        color: COLORS.text,
    },
    hint: { fontSize: FONT.small, color: COLORS.textMuted, marginBottom: SPACING.sm },
    info: { fontSize: FONT.small, color: COLORS.textMuted, marginBottom: SPACING.md },
    itemCard: {
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.md,
        padding: SPACING.md,
        marginBottom: SPACING.sm,
        borderWidth: 1,
        borderColor: COLORS.border,
    },
    itemRow: { flexDirection: "row", alignItems: "center", marginBottom: SPACING.sm },
    thumb: { width: 64, height: 80, borderRadius: RADIUS.md, backgroundColor: COLORS.border },
    thumbMissing: { opacity: 0.5 },
    itemText: { marginLeft: SPACING.sm, flex: 1 },
    itemName: { fontSize: FONT.body, fontWeight: "800", color: COLORS.text },
    itemRelationship: { fontSize: FONT.label, color: COLORS.textMuted },
    backWrap: { marginTop: SPACING.lg },
});
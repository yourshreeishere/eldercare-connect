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
    const router = useRouter();

    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState(null);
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
            setLoadError("We couldn't load the family photos.");
        } else {
            setItems(await attachPhotoUrls(data));
            setLoadError(null);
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
            Alert.alert("Missing info", "Please enter the person's name and how they are related.");
            return;
        }
        if (!photo) {
            Alert.alert("Missing photo", "Please choose a photo first.");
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
            Alert.alert("Could not save", "That did not save. Please check your connection and try again.");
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
        Alert.alert("Delete this person?", item.person_name, [
            { text: "Cancel", style: "cancel" },
            { text: "Delete", style: "destructive", onPress: () => deleteMemory(item) },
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
            Alert.alert("Could not delete", "Please try again.");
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
                    Memory Lane
                </Text>

                <View style={styles.card}>
                    <Text style={styles.sectionTitle}>Add a person</Text>

                    {photo ? (
                        <Image source={{ uri: photo.uri }} style={styles.preview} resizeMode="cover" />
                    ) : null}

                    <BigButton
                        label={photo ? "Choose a different photo" : "Choose a photo"}
                        variant="neutral"
                        onPress={pickPhoto}
                        height={56}
                    />

                    <TextInput
                        style={styles.input}
                        placeholder="Name, e.g. Priya"
                        placeholderTextColor="#6B7280"
                        accessibilityLabel="Name"
                        value={name}
                        onChangeText={setName}
                    />
                    <TextInput
                        style={styles.input}
                        placeholder="How related, e.g. daughter"
                        placeholderTextColor="#6B7280"
                        accessibilityLabel="How related"
                        value={relationship}
                        onChangeText={setRelationship}
                    />
                    <Text style={styles.hint}>It will be read aloud as: This is [name], your [relationship].</Text>

                    <BigButton
                        label="Save person"
                        variant="primary"
                        loading={saving}
                        onPress={saveMemory}
                        height={56}
                    />
                </View>

                <Text style={styles.sectionTitle}>Family photos</Text>

                {!!loadError && <ErrorCard message={loadError} onRetry={load} />}

                {loading && !loadError && <Text style={styles.info}>Loading...</Text>}

                {!loading && !loadError && items.length === 0 && (
                    <Text style={styles.info}>No photos yet.</Text>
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
                            label="Delete"
                            variant="neutral"
                            onPress={() => confirmDelete(item)}
                            height={48}
                        />
                    </View>
                ))}

                <View style={styles.backWrap}>
                    <BigButton label="Back" variant="neutral" onPress={goBack} />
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
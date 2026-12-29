import { useEffect, useState } from "react";
import { View, Text, TextInput, StyleSheet, Alert } from "react-native";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { supabase } from "../lib/supabase";
import { nameError, phoneError } from "../lib/profileFields";
import { hapticSuccess, hapticError } from "../lib/haptics";
import BigButton from "./BigButton";
import { COLORS, FONT, SPACING, RADIUS } from "../constants/theme";

export default function ProfileCard() {
    const { profile, refreshProfile } = useAuth();
    const { t } = useLanguage();
    const [name, setName] = useState("");
    const [phone, setPhone] = useState("");
    const [saving, setSaving] = useState(false);

    const profileId = profile ? profile.id : null;

    useEffect(() => {
        setName(profile && profile.display_name ? profile.display_name : "");
        setPhone(profile && profile.phone ? profile.phone : "");
    }, [profileId]);

    async function save() {
        if (!profile || saving) {
            return;
        }

        const problem = nameError(name) || phoneError(phone);
        if (problem) {
            Alert.alert(t("profile.invalidTitle"), t(problem));
            return;
        }

        setSaving(true);
        const { data, error } = await supabase
            .from("profiles")
            .update({
                display_name: name.trim() ? name.trim() : null,
                phone: phone.trim() ? phone.trim() : null,
            })
            .eq("id", profile.id)
            .select("id");
        setSaving(false);

        if (error || !data || data.length === 0) {
            console.log("Save details failed:", error ? error.message : "no rows updated");
            hapticError();
            Alert.alert(t("common.saveFailedTitle"), t("common.saveFailedBody"));
            return;
        }

        hapticSuccess();
        await refreshProfile();
        Alert.alert(t("profile.savedTitle"), t("profile.savedBody"));
    }

    if (!profile) {
        return null;
    }

    return (
        <View style={styles.card}>
            <Text style={styles.title} accessibilityRole="header">
                {t("profile.title")}
            </Text>

            <Text style={styles.label}>{t("profile.nameLabel")}</Text>
            <TextInput
                style={styles.input}
                placeholder={t("profile.namePlaceholder")}
                placeholderTextColor="#6B7280"
                accessibilityLabel={t("profile.nameLabel")}
                value={name}
                onChangeText={setName}
            />

            <Text style={styles.label}>{t("profile.phoneLabel")}</Text>
            <TextInput
                style={styles.input}
                placeholder={t("profile.phonePlaceholder")}
                placeholderTextColor="#6B7280"
                accessibilityLabel={t("profile.phoneLabel")}
                keyboardType="phone-pad"
                value={phone}
                onChangeText={setPhone}
            />

            <BigButton label={t("profile.save")} variant="primary" loading={saving} onPress={save} height={56} />
        </View>
    );
}

const styles = StyleSheet.create({
    card: {
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.md,
        padding: SPACING.md,
        marginBottom: SPACING.md,
        borderWidth: 1,
        borderColor: COLORS.border,
    },
    title: { fontSize: FONT.heading, fontWeight: "700", color: COLORS.text, marginBottom: SPACING.sm },
    label: { fontSize: FONT.label, fontWeight: "600", color: COLORS.text, marginBottom: SPACING.xs },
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
});
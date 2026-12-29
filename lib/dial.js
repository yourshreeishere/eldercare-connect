import { Alert, Linking } from "react-native";

export function dial(phone, t) {
    const digits = phone.replace(/[^\d+]/g, "");
    Linking.openURL(`tel:${digits}`).catch(() => {
        Alert.alert(t("call.failedTitle"), t("call.failedBody", { phone }));
    });
}
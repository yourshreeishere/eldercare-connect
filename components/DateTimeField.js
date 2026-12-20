import { Platform, View, Text, StyleSheet } from "react-native";
import DateTimePicker, { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import BigButton from "./BigButton";
import { useLanguage } from "../context/LanguageContext";
import { formatDateTime } from "../lib/describeWhen";
import { COLORS, FONT, SPACING } from "../constants/theme";

export default function DateTimeField({ label, value, onChange }) {
    const { t } = useLanguage();

    function openAndroidPicker() {
        DateTimePickerAndroid.open({
            value,
            mode: "date",
            minimumDate: new Date(),
            onChange: (dateEvent, pickedDate) => {
                if (dateEvent.type !== "set" || !pickedDate) {
                    return;
                }

                DateTimePickerAndroid.open({
                    value: pickedDate,
                    mode: "time",
                    onChange: (timeEvent, pickedTime) => {
                        if (timeEvent.type !== "set" || !pickedTime) {
                            return;
                        }
                        const combined = new Date(pickedDate);
                        combined.setHours(pickedTime.getHours(), pickedTime.getMinutes(), 0, 0);
                        onChange(combined);
                    },
                });
            },
        });
    }

    return (
        <View style={styles.wrap}>
            <Text style={styles.label}>{label}</Text>
            <Text style={styles.value}>{formatDateTime(value, t)}</Text>
            {Platform.OS === "android" ? (
                <BigButton
                    label={t("reminders.changeDateTime")}
                    variant="neutral"
                    onPress={openAndroidPicker}
                    height={56}
                />
            ) : (
                <DateTimePicker
                    value={value}
                    mode="datetime"
                    display="compact"
                    minimumDate={new Date()}
                    onChange={(event, picked) => {
                        if (picked) {
                            onChange(picked);
                        }
                    }}
                />
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    wrap: { marginBottom: SPACING.sm },
    label: { fontSize: FONT.label, fontWeight: "600", color: COLORS.text, marginBottom: SPACING.xs },
    value: { fontSize: FONT.body, fontWeight: "700", color: COLORS.primary, marginBottom: SPACING.sm },
});
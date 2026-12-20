import { Platform, View, Text, StyleSheet } from "react-native";
import DateTimePicker, { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import BigButton from "./BigButton";
import { COLORS, FONT, SPACING } from "../constants/theme";

function formatValue(date) {
    return date.toLocaleString([], {
        weekday: "short",
        day: "numeric",
        month: "short",
        hour: "numeric",
        minute: "2-digit",
    });
}

export default function DateTimeField({ label, value, onChange }) {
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
            <Text style={styles.value}>{formatValue(value)}</Text>
            {Platform.OS === "android" ? (
                <BigButton
                    label="Change date and time"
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
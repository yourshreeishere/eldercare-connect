import * as Haptics from "expo-haptics";

function run(fn) {
  try {
    Promise.resolve(fn()).catch(() => {});
  } catch (e) {
    // Haptics are a nicety. Never let them crash a screen.
  }
}

export function lightTap() {
  run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
}

export function hapticSuccess() {
  run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
}

export function hapticWarning() {
  run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning));
}

export function hapticError() {
  run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error));
}

import { Platform } from "react-native";
import * as Speech from "expo-speech";

// expo-speech has no gender field or filter — identifiers/names are the only
// signal, and they aren't portable across platforms or devices, so this has
// to be resolved at runtime from whatever's actually installed (per the
// expo-speech docs) rather than hardcoded. iOS Siri voices and Android
// network voices both spell "male"/"female" out in their name or identifier,
// which is what this matches on.
function pickMaleVoiceId(voices: Speech.Voice[]): string | undefined {
  const english = voices.filter((v) => v.language?.toLowerCase().startsWith("en"));
  const male = english.filter((v) => {
    const label = `${v.identifier} ${v.name}`.toLowerCase();
    return label.includes("male") && !label.includes("female");
  });
  const best = male.find((v) => v.quality === "Enhanced") ?? male[0];
  return best?.identifier;
}

// Resolved once per app session and cached (as the in-flight promise itself,
// so two calls before the lookup finishes still share one result) —
// repeatedly calling getAvailableVoicesAsync() on every announcement would be
// wasteful, and the installed voice list doesn't change while the app runs.
let voicePromise: Promise<string | undefined> | null = null;

export function getMaleVoiceId(): Promise<string | undefined> {
  if (Platform.OS === "web") return Promise.resolve(undefined);
  if (!voicePromise) {
    voicePromise = Speech.getAvailableVoicesAsync()
      .then(pickMaleVoiceId)
      .catch(() => undefined);
  }
  return voicePromise;
}

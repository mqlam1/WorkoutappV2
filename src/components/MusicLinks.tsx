import React, { useState } from "react";
import { Linking, Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { colors, radius, spacing } from "@/theme";

async function openMusicApp(url: string, failMessage: string, setError: (message: string | null) => void) {
  try {
    await Linking.openURL(url);
    setError(null);
  } catch {
    setError(failMessage);
  }
}

interface MusicButtonProps {
  label: string;
  icon: React.ComponentProps<typeof MaterialCommunityIcons>["name"];
  iconColor: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}

function MusicButton({ label, icon, iconColor, onPress, style }: MusicButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.btn, style, pressed && styles.btnPressed]}
    >
      <MaterialCommunityIcons name={icon} size={24} color={iconColor} />
    </Pressable>
  );
}

// A quick way to jump to the user's own music app before starting a workout.
// The app already mixes its bells/beeps on top of whatever's already playing
// (see setAudioModeAsync's mixWithOthers), so this just makes "play your own
// music" more discoverable than having to switch apps manually first.
export function MusicLinks({
  style,
  buttonStyle,
}: {
  style?: StyleProp<ViewStyle>;
  buttonStyle?: StyleProp<ViewStyle>;
}) {
  const [error, setError] = useState<string | null>(null);

  return (
    <View style={[styles.wrap, style]}>
      <Text style={styles.label}>🎵 Play your own music</Text>
      <View style={styles.row}>
        <MusicButton
          style={buttonStyle}
          label="Open Spotify"
          icon="spotify"
          iconColor="#1DB954"
          onPress={() => openMusicApp("spotify://", "Spotify isn't installed", setError)}
        />
        <MusicButton
          style={buttonStyle}
          label="Open Apple Music"
          icon="apple"
          iconColor={colors.text}
          onPress={() => openMusicApp("music://", "Apple Music isn't installed", setError)}
        />
        <MusicButton
          style={buttonStyle}
          label="Open Pandora"
          icon="pandora"
          iconColor="#005483"
          onPress={() => openMusicApp("pandora://", "Pandora isn't installed", setError)}
        />
      </View>
      {error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  label: { color: colors.textMuted, fontSize: 13, fontWeight: "600" },
  row: { flexDirection: "row", gap: spacing.sm },
  btn: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.md,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  btnPressed: { opacity: 0.8 },
  error: { color: colors.textMuted, fontSize: 13 },
});

import { useFonts } from "expo-font";
import { Barlow_500Medium } from "@expo-google-fonts/barlow/500Medium";
import { Barlow_600SemiBold } from "@expo-google-fonts/barlow/600SemiBold";
import { BarlowCondensed_700Bold } from "@expo-google-fonts/barlow-condensed/700Bold";
import { StyleSheet, TextStyle } from "react-native";
import { Barlow_500Medium_Italic } from "@expo-google-fonts/barlow/500Medium_Italic";

// The redesigned look, being rolled out screen by screen. Screens not yet moved
// over still use theme.ts.
export const redesignColors = {
  ink: "#171E23",
  inkDeep: "#090D11",
  line: "#2C383D",
  paper: "#F8E6CA", // matches the sketches' own paper
  yellow: "#F2F2F2",
  text: "#F5F7F8",
  textMuted: "#A7BAC8",
  trackOnYellow: "#A8A8A8",
  trackOnPaper: "#DCC6A3",
};

// Until the fonts arrive (or if they fail to), text falls back to the system
// font at a similar weight rather than naming a family that isn't registered.
export function useRedesignFonts() {
  const [loaded] = useFonts({
    Barlow_500Medium,
    Barlow_500Medium_Italic,
    Barlow_600SemiBold,
    BarlowCondensed_700Bold,
  });
  const face = (fontFamily: string, fontWeight: TextStyle["fontWeight"]): TextStyle =>
    loaded ? { fontFamily } : { fontWeight };
  return {
    display: face("BarlowCondensed_700Bold", "800"),
    strong: face("Barlow_600SemiBold", "600"),
    body: face("Barlow_500Medium", "500"),
    quote: loaded ? { fontFamily: "Barlow_500Medium_Italic" } : ({ fontStyle: "italic" } as TextStyle),
  };
}

// Navigation header for redesigned screens.
export const redesignHeader = {
  headerStyle: { backgroundColor: redesignColors.ink },
  headerTintColor: redesignColors.text,
  headerShadowVisible: false,
};

// Tab bar options for redesigned tabs.
export const redesignTabBar = {
  tabBarStyle: { backgroundColor: redesignColors.inkDeep, borderTopColor: redesignColors.line },
  tabBarActiveTintColor: redesignColors.yellow,
  tabBarInactiveTintColor: redesignColors.textMuted,
};

// Passed to <Button> as style / textStyle.
export const redesignButtons = StyleSheet.create({
  primary: { backgroundColor: redesignColors.yellow, minHeight: 56 },
  primaryText: { color: redesignColors.ink, fontSize: 18 },
  outline: { backgroundColor: "transparent", borderWidth: 2, borderColor: redesignColors.yellow, minHeight: 52 },
  outlineText: { color: redesignColors.yellow, fontSize: 17 },
});

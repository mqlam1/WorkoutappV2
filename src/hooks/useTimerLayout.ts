import { useWindowDimensions, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// Keep the same player mounted when the phone turns. Reserve the left column
// for it and leave the timer and controls in their normal reading order.
export function useTimerLayout(footer = true) {
  const { width, height } = useWindowDimensions();
  const { left, right, top, bottom } = useSafeAreaInsets();
  const usable = width - left - right;
  const wide = width > height && usable >= 480;
  const room = height - top - bottom;
  const panel = Math.max(140, Math.min(520, room - (footer ? 104 : 32)));
  const column = Math.min(usable * 0.49, usable - 308, panel * 1.6);
  const split: ViewStyle = {
    position: "relative", minHeight: panel, paddingLeft: column + 16,
    justifyContent: "center", gap: 3,
  };
  const media: ViewStyle = {
    position: "absolute", left: 0, top: "50%", marginTop: -panel / 2,
    height: panel, width: column,
  };
  return {
    wide, panel, split, media, height,
    sides: { paddingLeft: left, paddingRight: right },
    digits: Math.max(54, Math.min(176, panel - 132)),
  };
}

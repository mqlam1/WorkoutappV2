export const colors = {
  bg: "#090D11",
  bgElevated: "#1A1D23",
  card: "#1F232B",
  border: "#2A2F3A",
  text: "#F5F6F8",
  textMuted: "#9AA1AC",
  primary: "#F2F2F2",
  primaryMuted: "#2A2A2A",
  success: "#E6E6E6",
  warning: "#FFC24B",
  placeholder: "#6B7280",
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
};

export const radius = {
  sm: 8,
  md: 14,
  lg: 20,
  pill: 999,
};

export const typography = {
  title: { fontSize: 28, fontWeight: "700" as const, color: colors.text },
  heading: { fontSize: 20, fontWeight: "700" as const, color: colors.text },
  body: { fontSize: 15, fontWeight: "400" as const, color: colors.text },
  caption: { fontSize: 13, fontWeight: "400" as const, color: colors.textMuted },
  label: { fontSize: 13, fontWeight: "600" as const, color: colors.textMuted },
};

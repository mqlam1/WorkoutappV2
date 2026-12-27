import React from "react";
import { View, Text, StyleSheet } from "react-native";
import Svg, { Line, Polyline, Rect, Circle } from "react-native-svg";
import { colors, spacing } from "@/theme";

export interface ChartPoint {
  label: string;
  value: number;
}

const CHART_HEIGHT = 160;

export function BarChart({ data, suffix = "" }: { data: ChartPoint[]; suffix?: string }) {
  const width = Math.max(data.length * 48, 240);
  const max = Math.max(...data.map((d) => d.value), 1);
  const barWidth = Math.min(28, width / data.length - 12);

  return (
    <View>
      <Svg width={width} height={CHART_HEIGHT + 24}>
        {data.map((d, i) => {
          const x = i * (width / data.length) + (width / data.length - barWidth) / 2;
          const h = (d.value / max) * CHART_HEIGHT;
          const y = CHART_HEIGHT - h;
          return (
            <React.Fragment key={d.label + i}>
              <Rect x={x} y={y} width={barWidth} height={Math.max(h, 2)} rx={4} fill={colors.primary} />
            </React.Fragment>
          );
        })}
        <Line x1={0} y1={CHART_HEIGHT} x2={width} y2={CHART_HEIGHT} stroke={colors.border} strokeWidth={1} />
      </Svg>
      <View style={[styles.labelRow, { width }]}>
        {data.map((d, i) => (
          <Text key={d.label + i} style={[styles.axisLabel, { width: width / data.length }]} numberOfLines={1}>
            {d.label}
          </Text>
        ))}
      </View>
      {data.length > 0 && (
        <Text style={styles.caption}>
          Latest: {data[data.length - 1].value}
          {suffix}
        </Text>
      )}
    </View>
  );
}

export function LineChart({ data, suffix = "" }: { data: ChartPoint[]; suffix?: string }) {
  if (data.length === 0) {
    return <Text style={styles.caption}>No data yet.</Text>;
  }
  const width = Math.max(data.length * 50, 240);
  const max = Math.max(...data.map((d) => d.value), 1);
  const min = Math.min(...data.map((d) => d.value), 0);
  const range = Math.max(max - min, 1);
  const step = width / Math.max(data.length - 1, 1);

  const points = data.map((d, i) => {
    const x = i * step;
    const y = CHART_HEIGHT - ((d.value - min) / range) * (CHART_HEIGHT - 12) - 6;
    return { x, y };
  });
  const polylinePoints = points.map((p) => `${p.x},${p.y}`).join(" ");

  return (
    <View>
      <Svg width={width} height={CHART_HEIGHT + 24}>
        <Line x1={0} y1={CHART_HEIGHT} x2={width} y2={CHART_HEIGHT} stroke={colors.border} strokeWidth={1} />
        <Polyline points={polylinePoints} fill="none" stroke={colors.primary} strokeWidth={2.5} />
        {points.map((p, i) => (
          <Circle key={i} cx={p.x} cy={p.y} r={4} fill={colors.primary} />
        ))}
      </Svg>
      <View style={[styles.labelRow, { width }]}>
        {data.map((d, i) => (
          <Text key={d.label + i} style={[styles.axisLabel, { width: step }]} numberOfLines={1}>
            {i % Math.ceil(data.length / 6) === 0 ? d.label : ""}
          </Text>
        ))}
      </View>
      <Text style={styles.caption}>
        Latest: {data[data.length - 1].value}
        {suffix}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  labelRow: { flexDirection: "row" },
  axisLabel: { color: colors.textMuted, fontSize: 11, textAlign: "center" },
  caption: { color: colors.textMuted, fontSize: 13, marginTop: spacing.sm },
});

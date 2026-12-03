import { View } from "react-native";
import Svg, { Circle, Line, Path, Rect } from "react-native-svg";
import { AppText } from "@/components/ui";
import { palette } from "@/theme";

const WIDTH = 320;
const HEIGHT = 160;
const PAD = 12;

// Line chart of home readings (oldest → newest); `band` shades the usual range.
const TrendChart = ({ points, series, band }) => {
  if (points.length < 2) {
    return <AppText variant="small" color={palette.slate[500]} align="center">Add at least two readings to see the trend.</AppText>;
  }
  const values = points.flatMap((point) => series.map((line) => point.values[line.key]).filter(Number.isFinite));
  const low = Math.min(...values, band?.[0] ?? Infinity);
  const high = Math.max(...values, band?.[1] ?? -Infinity);
  const span = high - low || 1;
  const min = low - span * 0.1;
  const max = high + span * 0.1;
  const times = points.map((point) => new Date(point.at).getTime());
  const first = Math.min(...times);
  const last = Math.max(...times);
  const x = (time) => PAD + ((time - first) / (last - first || 1)) * (WIDTH - PAD * 2);
  const y = (value) => PAD + (1 - (value - min) / (max - min)) * (HEIGHT - PAD * 2);
  return (
    <View accessibilityLabel={`Trend of ${series.map((line) => line.label).join(" and ")}`}>
      <Svg width="100%" height={HEIGHT} viewBox={`0 0 ${WIDTH} ${HEIGHT}`}>
        {band ? <Rect x={PAD} y={y(band[1])} width={WIDTH - PAD * 2} height={Math.max(0, y(band[0]) - y(band[1]))} fill="#d1fae5" /> : null}
        <Line x1={PAD} x2={WIDTH - PAD} y1={HEIGHT - PAD} y2={HEIGHT - PAD} stroke={palette.slate[200]} />
        {series.map((line) => {
          const linePoints = points.filter((point) => Number.isFinite(point.values[line.key]));
          const d = linePoints.map((point, index) => `${index ? "L" : "M"}${x(new Date(point.at).getTime()).toFixed(1)},${y(point.values[line.key]).toFixed(1)}`).join(" ");
          return (
            <Svg key={line.key}>
              <Path d={d} stroke={line.color} strokeWidth={2.5} fill="none" strokeLinejoin="round" />
              {linePoints.map((point) => <Circle key={`${line.key}-${point.at}`} cx={x(new Date(point.at).getTime())} cy={y(point.values[line.key])} r={3.5} fill="#ffffff" stroke={line.color} strokeWidth={2} />)}
            </Svg>
          );
        })}
      </Svg>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
        {series.map((line) => (
          <View key={line.key} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: line.color }} />
            <AppText variant="caption" color={palette.slate[600]}>{line.label}</AppText>
          </View>
        ))}
      </View>
    </View>
  );
};

export default TrendChart;

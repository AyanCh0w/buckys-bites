import Svg, { Rect } from "react-native-svg";
import { useTheme } from "../state/ThemeProvider";

/** Drawn to match the rounded, open strokes of our navigation artwork. */
export function HomeLayoutArt({ size = 28 }: { size?: number }) {
  const { colors } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <Rect
        x={3}
        y={3}
        width={11}
        height={16}
        rx={3.5}
        fill={colors.accentLight}
        stroke={colors.accent}
        strokeWidth={1.7}
      />
      <Rect
        x={18}
        y={3}
        width={11}
        height={9}
        rx={3.5}
        fill="none"
        stroke={colors.ink}
        strokeWidth={1.7}
      />
      <Rect
        x={18}
        y={16}
        width={11}
        height={13}
        rx={3.5}
        fill="none"
        stroke={colors.ink}
        strokeWidth={1.7}
      />
      <Rect x={3} y={23} width={11} height={6} rx={3} fill={colors.accent} />
    </Svg>
  );
}

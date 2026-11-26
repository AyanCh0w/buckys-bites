import Svg, { Circle, G, Path, Rect } from "react-native-svg";
import { Platform } from "react-native";

// Original 24-point drawings: the same rounded strokes and open geometry as
// app-icons/navigation. Keep small utility controls crisp in either theme.
const star =
  "m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9Z";
const bubble =
  "M7 4h10a4 4 0 0 1 4 4v6a4 4 0 0 1-4 4h-6l-5 3v-3a4 4 0 0 1-3-4V8a4 4 0 0 1 4-4Z";
const glyphs = {
  "chevron-back": <Path d="m15 5-7 7 7 7" />,
  "chevron-forward": <Path d="m9 5 7 7-7 7" />,
  "chevron-down": <Path d="m5 9 7 7 7-7" />,
  "chevron-up": <Path d="m5 15 7-7 7 7" />,
  add: <Path d="M12 5v14M5 12h14" />,
  remove: <Path d="M5 12h14" />,
  close: <Path d="m6 6 12 12M6 18 18 6" />,
  "arrow-forward": <Path d="M4 12h15m-6-6 6 6-6 6" />,
  "arrow-up": <Path d="M12 20V4m-6 6 6-6 6 6" />,
  "arrow-down": <Path d="M12 4v16m-6-6 6 6 6-6" />,
  checkmark: <Path d="m5 12 4.5 5L20 6" />,
  "checkmark-circle": (
    <>
      <Circle cx={12} cy={12} r={9} />
      <Path d="m7.5 12 3 3.5 6-7" />
    </>
  ),
  "ellipse-outline": <Circle cx={12} cy={12} r={9} />,
  "information-circle-outline": (
    <>
      <Circle cx={12} cy={12} r={9} />
      <Path d="M12 11v6m0-10v.2" />
    </>
  ),
  "alert-circle-outline": (
    <>
      <Circle cx={12} cy={12} r={9} />
      <Path d="M12 7v6m0 4v.2" />
    </>
  ),
  "calendar-outline": (
    <>
      <Rect x={3} y={5} width={18} height={16} rx={3} />
      <Path d="M7 3v5m10-5v5M3 10h18m-14 4h2m5 0h3m-10 3h2" />
    </>
  ),
  "time-outline": (
    <>
      <Circle cx={12} cy={12} r={9} />
      <Path d="M12 6v6l4 2" />
    </>
  ),
  "options-outline": (
    <>
      <Path d="M4 6h6m5 0h5M4 12h11m5 0h0M4 18h3m5 0h8" />
      <Circle cx={12.5} cy={6} r={2.5} />
      <Circle cx={17.5} cy={12} r={2.5} />
      <Circle cx={9.5} cy={18} r={2.5} />
    </>
  ),
  "settings-outline": (
    <>
      <Path d="m10 3-.7 2.6-2 .9-2.4-.8-1.8 3 1.8 1.9v2.5l-1.8 1.8 1.8 3 2.5-.7 2 .9L10 21h4l.7-2.6 2-.9 2.4.8 1.8-3-1.8-1.9v-2.5l1.8-1.8-1.8-3-2.5.7-2-.9L14 3Z" />
      <Circle cx={12} cy={12} r={3.3} />
    </>
  ),
  "create-outline": (
    <>
      <Path d="M12 4H6a3 3 0 0 0-3 3v11a3 3 0 0 0 3 3h11a3 3 0 0 0 3-3v-6M9 15l1-4L19 2l3 3-9 9-4 1Zm8-11 3 3" />
    </>
  ),
  "ellipsis-horizontal": (
    <>
      <Circle cx={5} cy={12} r={1} />
      <Circle cx={12} cy={12} r={1} />
      <Circle cx={19} cy={12} r={1} />
    </>
  ),
  "star-outline": <Path d={star} />,
  star: <Path d={star} fill="currentColor" />,
  "bookmark-outline": (
    <Path d="M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16l-6-4Z" />
  ),
  bookmark: (
    <Path
      d="M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16l-6-4Z"
      fill="currentColor"
    />
  ),
  "trash-outline": (
    <>
      <Path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7" />
    </>
  ),
  "flag-outline": <Path d="M5 22V3c5-4 9 4 15 0v11c-6 4-10-4-15 0" />,
  "heart-outline": (
    <Path d="M12 21C8 17 2 13 2 8a5 5 0 0 1 10-1 5 5 0 0 1 10 1c0 5-6 9-10 13Z" />
  ),
  "person-outline": (
    <>
      <Circle cx={12} cy={7} r={4} />
      <Path d="M4 21v-2a8 6 0 0 1 16 0v2" />
    </>
  ),
  "lock-closed-outline": (
    <>
      <Rect x={5} y={10} width={14} height={11} rx={3} />
      <Path d="M8 10V6a4 4 0 0 1 8 0v4m-4 5v2" />
    </>
  ),
  "restaurant-outline": (
    <>
      <Circle cx={13} cy={12} r={6} />
      <Path d="M3 3v5a2 2 0 0 0 4 0V3M5 3v18m16-18v18" />
    </>
  ),
  "chatbubbles-outline": (
    <>
      <Path d={bubble} />
      <Path d="M8 9h8m-8 4h5" />
    </>
  ),
  "keypad-outline": (
    <>
      <Rect x={2} y={3} width={20} height={12} rx={3} />
      <Path d="M6 7h.1m4 0h.1m4 0h.1m4 0h.1M7 11h10m-9 7 4 3 4-3" />
    </>
  ),
  "open-outline": (
    <>
      <Path d="M14 3h7v7m0-7L10 14M10 5H6a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-4" />
    </>
  ),
  "thumbs-up-outline": (
    <Path d="M8 21H3V10h5m0 11h10l3-10-1-2h-6l1-6-3-1-4 8v11Z" />
  ),
  "thumbs-down-outline": (
    <G rotation={180} origin="12,12">
      <Path d="M8 21H3V10h5m0 11h10l3-10-1-2h-6l1-6-3-1-4 8v11Z" />
    </G>
  ),
} as const;

export function hasActionGlyph(name: string): name is keyof typeof glyphs {
  return Object.prototype.hasOwnProperty.call(glyphs, name);
}

export function ActionGlyph({
  name,
  size,
  color,
}: {
  name: keyof typeof glyphs;
  size: number;
  color: string;
}) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      color={color}
      stroke={color}
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      accessible={Platform.OS === "web" ? undefined : false}
      aria-hidden
    >
      {glyphs[name]}
    </Svg>
  );
}

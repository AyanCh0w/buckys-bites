import {
  Divider,
  HStack,
  Image,
  Link,
  Spacer,
  Text,
  VStack,
} from "@expo/ui/swift-ui";
import {
  containerBackground,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  minimumScaleFactor,
  widgetURL,
} from "@expo/ui/swift-ui/modifiers";
import { createWidget, type WidgetEnvironment } from "expo-widgets";
import type { WidgetSnapshot } from "../lib/widget-data";
import { INITIAL_WIDGET_PROPS } from "./initial-props";

export type DailyMenuWidgetProps = Pick<
  WidgetSnapshot,
  | "schemaVersion"
  | "date"
  | "dateLabel"
  | "generatedAt"
  | "meal"
  | "menus"
  | "menuMessage"
> & { expired?: boolean };

// Widget functions run outside the app. Keep every value and helper they use
// inside this function, and pass menu data through the timeline props.
const DailyMenuLayout = (
  props: DailyMenuWidgetProps,
  environment: WidgetEnvironment,
) => {
  "widget";
  const small = environment.widgetFamily === "systemSmall";
  const large =
    environment.widgetFamily === "systemLarge" ||
    environment.widgetFamily === "systemExtraLarge";
  const dark = environment.colorScheme === "dark";
  const tinted =
    environment.widgetRenderingMode === "accented" ||
    environment.widgetRenderingMode === "vibrant";
  const accent = tinted
    ? dark
      ? "#FFFFFF"
      : "#111113"
    : dark
      ? "#F08091"
      : "#A32035";
  const ink = dark ? "#F5F5F7" : "#161616";
  const muted = dark ? "#B5BEC6" : "#425766";
  const stations = props.menus[props.meal] ?? [];
  const station = stations[0];
  const menuURL = "buckysbites://menu";
  const meals: ("Lunch" | "Dinner")[] = large
    ? ["Lunch", "Dinner"]
    : [props.meal];
  const empty = props.expired
    ? "Open Bucky’s Bites to refresh."
    : (props.menuMessage ?? "Open the app to load today’s menu.");

  return (
    <VStack
      alignment="leading"
      spacing={small ? 7 : large ? 10 : 6}
      modifiers={[
        frame({
          maxWidth: Infinity,
          maxHeight: Infinity,
          alignment: "topLeading",
        }),
        containerBackground(dark ? "#1C1C1E" : "#FFFFFF", "widget"),
        widgetURL(small && station ? station.url : menuURL),
      ]}
    >
      <HStack spacing={5}>
        <Image systemName="fork.knife" size={11} color={accent} />
        <Text
          modifiers={[
            font({ size: 11, weight: "bold" }),
            foregroundStyle(accent),
            lineLimit(1),
          ]}
        >
          {small ? props.meal.toUpperCase() : "TODAY’S MENU"}
        </Text>
        <Spacer minLength={0} />
        {!small && (
          <Text
            modifiers={[
              font({ size: 11, weight: "medium" }),
              foregroundStyle(muted),
              lineLimit(1),
            ]}
          >
            {props.dateLabel || "Bucky’s Bites"}
          </Text>
        )}
      </HStack>
      {small ? (
        <VStack alignment="leading" spacing={5}>
          <Text
            modifiers={[
              font({ size: 18, weight: "bold", design: "rounded" }),
              foregroundStyle(ink),
              lineLimit(1),
              minimumScaleFactor(0.8),
            ]}
          >
            {station?.name ?? "On the menu"}
          </Text>
          <Text
            modifiers={[
              font({ size: 13, weight: "medium" }),
              foregroundStyle(muted),
              lineLimit(2),
            ]}
          >
            {station?.items[0]?.name ?? station?.message ?? empty}
          </Text>
        </VStack>
      ) : large ? (
        <VStack alignment="leading" spacing={12}>
          {meals.map((meal, mealIndex) => (
            <VStack key={meal} alignment="leading" spacing={7}>
              {mealIndex > 0 && <Divider />}
              <HStack spacing={6}>
                <Image
                  systemName={meal === "Lunch" ? "sun.max" : "moon"}
                  size={13}
                  color={accent}
                />
                <Text
                  modifiers={[
                    font({ size: 19, weight: "bold", design: "rounded" }),
                    foregroundStyle(ink),
                  ]}
                >
                  {meal}
                </Text>
                <Spacer minLength={0} />
                {meal === props.meal && (
                  <Text
                    modifiers={[
                      font({ size: 10, weight: "semibold" }),
                      foregroundStyle(accent),
                    ]}
                  >
                    CURRENT MEAL
                  </Text>
                )}
              </HStack>
              {(props.menus[meal] ?? []).slice(0, 2).map((entry) => (
                <Link key={entry.key} destination={entry.url}>
                  <VStack
                    alignment="leading"
                    spacing={2}
                    modifiers={[
                      frame({ maxWidth: Infinity, alignment: "leading" }),
                    ]}
                  >
                    <Text
                      modifiers={[
                        font({ size: 12, weight: "semibold" }),
                        foregroundStyle(accent),
                        lineLimit(1),
                      ]}
                    >
                      {entry.name}
                    </Text>
                    <Text
                      modifiers={[
                        font({ size: 13, weight: "medium" }),
                        foregroundStyle(ink),
                        lineLimit(1),
                      ]}
                    >
                      {entry.items
                        .map((item) => item.name)
                        .slice(0, 2)
                        .join(" · ") ||
                        entry.message ||
                        "Menu not posted"}
                    </Text>
                  </VStack>
                </Link>
              ))}
              {!props.menus[meal]?.length && (
                <Text
                  modifiers={[
                    font({ size: 13 }),
                    foregroundStyle(muted),
                    lineLimit(2),
                  ]}
                >
                  {empty}
                </Text>
              )}
            </VStack>
          ))}
        </VStack>
      ) : (
        <VStack alignment="leading" spacing={5}>
          <Text
            modifiers={[
              font({ size: 21, weight: "bold", design: "rounded" }),
              foregroundStyle(ink),
            ]}
          >
            {props.meal}
          </Text>
          <HStack alignment="top" spacing={16}>
            {stations.slice(0, 2).map((entry) => (
              <Link
                key={entry.key}
                destination={entry.url}
                modifiers={[
                  frame({ maxWidth: Infinity, alignment: "topLeading" }),
                ]}
              >
                <VStack alignment="leading" spacing={3}>
                  <Text
                    modifiers={[
                      font({ size: 12, weight: "semibold" }),
                      foregroundStyle(accent),
                      lineLimit(1),
                      minimumScaleFactor(0.85),
                    ]}
                  >
                    {entry.name}
                  </Text>
                  <Text
                    modifiers={[
                      font({ size: 12, weight: "medium" }),
                      foregroundStyle(ink),
                      lineLimit(2),
                    ]}
                  >
                    {entry.items
                      .slice(0, 2)
                      .map((item) => item.name)
                      .join(" · ") ||
                      entry.message ||
                      "Menu not posted"}
                  </Text>
                </VStack>
              </Link>
            ))}
            {!stations.length && (
              <Text
                modifiers={[
                  font({ size: 13 }),
                  foregroundStyle(muted),
                  lineLimit(2),
                ]}
              >
                {empty}
              </Text>
            )}
          </HStack>
        </VStack>
      )}
      <Spacer minLength={0} />
      <HStack spacing={4}>
        <Text
          modifiers={[
            font({ size: 10, weight: "medium" }),
            foregroundStyle(muted),
            lineLimit(1),
          ]}
        >
          {small
            ? props.dateLabel || "Bucky’s Bites"
            : "Bucky’s Bites · Santa Clara"}
        </Text>
        <Spacer minLength={0} />
        {!small && (
          <Image systemName="arrow.up.right" size={10} color={muted} />
        )}
      </HStack>
    </VStack>
  );
};

export default createWidget<DailyMenuWidgetProps>(
  "DailyMenuWidget",
  DailyMenuLayout,
  INITIAL_WIDGET_PROPS,
);

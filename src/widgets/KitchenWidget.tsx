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

export type KitchenWidgetProps = Pick<
  WidgetSnapshot,
  | "schemaVersion"
  | "date"
  | "dateLabel"
  | "generatedAt"
  | "meal"
  | "kitchens"
  | "menuMessage"
> & { expired?: boolean };

export type KitchenConfiguration = {
  kitchenKey: string;
  mode: "featured" | "favorites";
};

const KitchenLayout = (
  props: KitchenWidgetProps,
  environment: WidgetEnvironment<KitchenConfiguration>,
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
  const key = (environment.configuration?.kitchenKey ?? "global_grill").replace(
    /_/g,
    "-",
  );
  const favorites = environment.configuration?.mode === "favorites";
  const kitchen = props.kitchens.find((entry) => entry.key === key);
  const items =
    (favorites ? kitchen?.favoriteItems : kitchen?.rotatingItems) ?? [];
  const visible = items.slice(0, small ? 1 : large ? 3 : 2);
  const title =
    kitchen?.name ?? (key === "fresh-bytes" ? "Fresh Bytes" : "Your kitchen");
  const empty = props.expired
    ? "Open Bucky’s Bites to refresh."
    : ((favorites ? kitchen?.favoritesMessage : kitchen?.message) ??
      "Open Bucky’s Bites to load this kitchen.");
  const url = kitchen?.url ?? "buckysbites://menu";

  return (
    <VStack
      alignment="leading"
      spacing={large ? 9 : 6}
      modifiers={[
        frame({
          maxWidth: Infinity,
          maxHeight: Infinity,
          alignment: "topLeading",
        }),
        containerBackground(dark ? "#1C1C1E" : "#FFFFFF", "widget"),
        widgetURL(small ? (visible[0]?.url ?? url) : url),
      ]}
    >
      <HStack spacing={5}>
        <Image
          systemName={favorites ? "heart.fill" : "fork.knife"}
          size={11}
          color={accent}
        />
        <Text
          modifiers={[
            font({ size: 10, weight: "bold" }),
            foregroundStyle(accent),
            lineLimit(1),
          ]}
        >
          {favorites ? "YOUR FAVORITES" : "KITCHEN PICKS"}
        </Text>
        <Spacer minLength={0} />
        {!small && (
          <Text
            modifiers={[
              font({ size: 11, weight: "medium" }),
              foregroundStyle(muted),
            ]}
          >
            {props.meal}
          </Text>
        )}
      </HStack>
      <Text
        modifiers={[
          font({
            size: small ? 18 : large ? 23 : 21,
            weight: "bold",
            design: "rounded",
          }),
          foregroundStyle(ink),
          lineLimit(1),
          minimumScaleFactor(0.8),
        ]}
      >
        {title}
      </Text>
      {small ? (
        <Text
          modifiers={[
            font({ size: 13, weight: "medium" }),
            foregroundStyle(muted),
            lineLimit(2),
          ]}
        >
          {visible[0]?.name ?? empty}
        </Text>
      ) : large ? (
        <VStack alignment="leading" spacing={12}>
          {visible.map((item, index) => (
            <VStack key={item.id} alignment="leading" spacing={10}>
              {index > 0 && <Divider />}
              <Link destination={item.url}>
                <HStack alignment="top" spacing={10}>
                  <Text
                    modifiers={[
                      font({ size: 11, weight: "bold", design: "monospaced" }),
                      foregroundStyle(accent),
                    ]}
                  >
                    {String(index + 1).padStart(2, "0")}
                  </Text>
                  <VStack
                    alignment="leading"
                    spacing={4}
                    modifiers={[
                      frame({ maxWidth: Infinity, alignment: "leading" }),
                    ]}
                  >
                    <Text
                      modifiers={[
                        font({ size: 15, weight: "semibold" }),
                        foregroundStyle(ink),
                        lineLimit(2),
                      ]}
                    >
                      {item.name}
                    </Text>
                    <Text
                      modifiers={[
                        font({ size: 11 }),
                        foregroundStyle(muted),
                        lineLimit(1),
                      ]}
                    >
                      {favorites && item.personalRating !== null
                        ? `Your rating: ${item.personalRating}/5`
                        : item.calories !== null
                          ? `${Math.round(item.calories)} cal${item.protein !== null ? ` · ${Math.round(item.protein)}g protein` : ""}`
                          : "View dish"}
                    </Text>
                  </VStack>
                  <Image systemName="chevron.right" size={10} color={muted} />
                </HStack>
              </Link>
            </VStack>
          ))}
          {!visible.length && (
            <Text
              modifiers={[
                font({ size: 14 }),
                foregroundStyle(muted),
                lineLimit(4),
              ]}
            >
              {empty}
            </Text>
          )}
        </VStack>
      ) : (
        <HStack alignment="top" spacing={16}>
          {visible.map((item) => (
            <Link
              key={item.id}
              destination={item.url}
              modifiers={[frame({ maxWidth: Infinity, alignment: "leading" })]}
            >
              <VStack alignment="leading" spacing={3}>
                <Text
                  modifiers={[
                    font({ size: 13, weight: "semibold" }),
                    foregroundStyle(ink),
                    lineLimit(2),
                  ]}
                >
                  {item.name}
                </Text>
                <Text
                  modifiers={[
                    font({ size: 10 }),
                    foregroundStyle(muted),
                    lineLimit(1),
                  ]}
                >
                  {favorites && item.personalRating !== null
                    ? `${item.personalRating}/5 from you`
                    : item.calories !== null
                      ? `${Math.round(item.calories)} cal`
                      : "View dish"}
                </Text>
              </VStack>
            </Link>
          ))}
          {!visible.length && (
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
            : favorites
              ? "Your 4 & 5 star dishes"
              : props.expired
                ? "Open to refresh"
                : "Bucky’s Bites · Featured today"}
        </Text>
        <Spacer minLength={0} />
        {!small && (
          <Image systemName="arrow.up.right" size={10} color={muted} />
        )}
      </HStack>
    </VStack>
  );
};

export default createWidget<KitchenWidgetProps, KitchenConfiguration>(
  "KitchenWidget",
  KitchenLayout,
  INITIAL_WIDGET_PROPS,
);

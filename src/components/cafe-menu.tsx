import { useState, type ReactNode } from "react";
import { Link, router, type Href } from "expo-router";
import {
  ScrollView,
  StyleSheet,
  View,
  Text,
  useWindowDimensions,
  type ScrollViewProps,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { displayName } from "../lib/domain";
import { itemCategory, type CafeMenuItem } from "../lib/cafe-menu-items";
import { assets } from "../data/assets";
import { menuSectionLabel } from "../lib/menu";
import { fontFamily, textSizes } from "../lib/fonts";
import { money } from "../lib/menu-options";
import type { Offering } from "../lib/types";
import { useApp } from "../state/AppProvider";
import { useTheme } from "../state/ThemeProvider";
import { foodArtwork, openDish } from "./Food";
import {
  AssetImage,
  EmptyState,
  FixedScreen,
  Icon,
  T,
  Tap,
  tabContentBottomPadding,
} from "./ui";
import { MenuEntrance } from "./MenuEntrance";
import { ScrollEdgeFade } from "./scroll-under-bar";
import {
  BakeryThumbnail,
  makePicker,
  useBakeryThumbnails,
} from "./bakery-thumbnail";

const sectionLabels = new Map([
  ["Pastries", "Pastries"],
  ["Hot Drinks", "Hot Drinks"],
  ["Cold Drinks", "Cold Drinks"],
  ["Breakfast Grab & Go", "Breakfast"],
  ["Fruit & Fruit Cup", "Fruit"],
]);

function menuPrice(offering?: Offering) {
  if (offering?.price != null) return money(offering.price);
  const prices = (offering?.serving_options ?? [])
    .map((size) => size.price)
    .filter((price): price is number => price != null);
  if (!prices.length) return undefined;
  const lowest = Math.min(...prices);
  return lowest === Math.max(...prices)
    ? money(lowest)
    : `From ${money(lowest)}`;
}

function itemArtwork(
  catalog: Parameters<typeof foodArtwork>[0],
  item: CafeMenuItem,
) {
  return item.reference
    ? assets[item.reference.artwork]
    : foodArtwork(catalog, item.food);
}

const coverSize = 96;
const collageSize = 120;
const pairLayout = [
  { size: 64, left: 2, top: 10, angle: "-8deg" },
  { size: 61, left: 30, top: 25, angle: "7deg" },
];
const trioLayout = [
  { size: 57, left: 3, top: 10, angle: "-9deg" },
  { size: 54, left: 39, top: 12, angle: "8deg" },
  { size: 57, left: 21, top: 33, angle: "-3deg" },
];

function CafeCategoryCover({
  sources,
  size,
  fallback,
}: {
  sources: (number | string)[];
  size: number;
  fallback: ReactNode;
}) {
  if (sources.length < 2)
    return (
      <BakeryThumbnail source={sources[0]} size={size} fallback={fallback} />
    );

  const layout = sources.length === 2 ? pairLayout : trioLayout;
  const scale = size / coverSize;
  return (
    <View
      style={{ width: size, height: size }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {layout.map(({ size: itemSize, left, top, angle }, index) => (
        <BakeryThumbnail
          key={sources[index]}
          source={sources[index]}
          size={itemSize * scale}
          style={{
            position: "absolute",
            left: left * scale,
            top: top * scale,
            transform: [{ rotate: angle }],
          }}
          fallback={null}
        />
      ))}
    </View>
  );
}

function categoryLabel(category: string) {
  if (category === "Milk Tea Bar") return "Boba & Milk Tea";
  return (
    sectionLabels.get(category) ?? (menuSectionLabel(category) || "Other Items")
  );
}

export function CafeMenu({
  items,
  categoryOrder = [],
  categoryHref,
  children,
  refreshControl,
  tab = false,
  collage = false,
  closed = false,
  topInset = 0,
}: {
  items: CafeMenuItem[];
  categoryOrder?: readonly string[];
  categoryHref: (category: string) => Href;
  children?: ReactNode;
  refreshControl?: ScrollViewProps["refreshControl"];
  tab?: boolean;
  collage?: boolean;
  closed?: boolean;
  topInset?: number;
}) {
  const { colors, s } = useTheme();
  const { bottom } = useSafeAreaInsets();
  const { catalog } = useApp();
  const { picks } = useBakeryThumbnails();
  const [pickCollage] = useState(() =>
    collage ? makePicker() : picks.categories,
  );
  const pickCovers = collage ? pickCollage : picks.categories;
  const groups = new Map<string, CafeMenuItem[]>();
  for (const item of items) {
    const key = itemCategory(item);
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  const ordered = [
    ...new Set([...categoryOrder, ...sectionLabels.keys(), ...groups.keys()]),
  ];
  const fillRows = groups.size >= sectionLabels.size;

  return (
    <ScrollView
      refreshControl={refreshControl}
      style={styles.fill}
      contentInsetAdjustmentBehavior="never"
      contentContainerStyle={[
        s.inset,
        styles.grow,
        {
          paddingTop: topInset,
          paddingBottom: tab ? tabContentBottomPadding : bottom + 12,
        },
      ]}
    >
      {children}
      {ordered
        .filter((key) => groups.has(key))
        .map((key, sectionIndex) => {
          const items = groups.get(key);
          if (!items) return null;
          const label = categoryLabel(key);
          const count = `${items.length} ${items.length === 1 ? "item" : "items"}`;
          const covers = pickCovers(
            items.map((item) => itemArtwork(catalog, item)),
            collage ? 3 : 1,
          );
          return (
            <MenuEntrance
              key={key}
              sequence={sectionIndex}
              style={[
                styles.section,
                { borderColor: colors.rule },
                fillRows && styles.grow,
              ]}
            >
              <Link href={categoryHref(key)} asChild push>
                <Tap
                  padding="none"
                  accessibilityRole="link"
                  accessibilityLabel={`${label}, ${count}`}
                  style={{
                    flexGrow: fillRows ? 1 : undefined,
                    marginHorizontal: -12,
                    marginVertical: 4,
                  }}
                  contentStyle={[
                    styles.categoryRow,
                    collage && styles.collageRow,
                    fillRows && styles.grow,
                  ]}
                >
                  <View style={{ opacity: closed ? 0.35 : 1 }}>
                    <CafeCategoryCover
                      sources={covers}
                      size={collage ? collageSize : coverSize}
                      fallback={
                        <Icon
                          name="restaurant-outline"
                          size={36}
                          color={colors.faint}
                        />
                      }
                    />
                  </View>
                  <View style={styles.categoryCopy}>
                    <T
                      style={[
                        styles.categoryName,
                        closed && { color: colors.muted },
                      ]}
                    >
                      {label}
                    </T>
                    <T style={s.caption}>{count}</T>
                  </View>
                  <Icon
                    name="chevron-forward"
                    size={16}
                    color={closed ? colors.faint : colors.muted}
                  />
                </Tap>
              </Link>
            </MenuEntrance>
          );
        })}
    </ScrollView>
  );
}

export function CafeCategory({
  category,
  cafeName,
  items,
  date,
  refreshControl,
  notice,
  closed = false,
}: {
  category: string;
  cafeName: string;
  items: CafeMenuItem[];
  date: string;
  refreshControl?: ScrollViewProps["refreshControl"];
  notice?: ReactNode;
  closed?: boolean;
}) {
  const { colors, s } = useTheme();
  const { bottom } = useSafeAreaInsets();
  const { catalog } = useApp();
  const { width, fontScale } = useWindowDimensions();
  const categoryItems = items.filter((item) => itemCategory(item) === category);
  const columns =
    fontScale > 1.4
      ? 1
      : width < 420 || fontScale > 1.1 || categoryItems.length <= 4
        ? 2
        : 3;
  const mixedMenu = categoryItems.some((item) => !item.reference);

  return (
    <FixedScreen back extendToBottom title={categoryLabel(category)}>
      <ScrollEdgeFade inline edge="top" id="cafeCategoryEdge" />
      <ScrollView
        style={styles.fill}
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={[s.inset, { paddingBottom: bottom + 12 }]}
        refreshControl={refreshControl}
      >
        <T style={[s.caption, styles.cafeName]}>{cafeName}</T>
        {notice}
        {categoryItems.length === 0 ? (
          <EmptyState
            title="No Items Listed"
            text="There are no matching items in this category today."
          />
        ) : (
          <View style={styles.grid}>
            {categoryItems.map((item, index) => {
              const { food, offering, meal, reference } = item;
              const name = displayName(food.name);
              const price = reference
                ? money(reference.price)
                : menuPrice(offering);
              return (
                <MenuEntrance
                  key={offering?.id ?? food.id}
                  sequence={Math.floor(index / columns)}
                  style={[
                    styles.product,
                    {
                      width: `${100 / Math.min(columns, categoryItems.length)}%`,
                    },
                  ]}
                >
                  <Tap
                    padding="card"
                    accessibilityLabel={[name, price]
                      .filter(Boolean)
                      .join(", ")}
                    onPress={() =>
                      reference
                        ? router.push({
                            pathname: "/fresh-bytes/[item]",
                            params: { item: reference.id },
                          })
                        : openDish(food, date, meal, offering?.id)
                    }
                  >
                    <View style={styles.photo}>
                      <AssetImage
                        source={itemArtwork(catalog, item)}
                        style={[styles.art, closed && { opacity: 0.55 }]}
                        accessibilityLabel={`${name}, illustrative image`}
                        fallback={
                          <Icon
                            name="restaurant-outline"
                            size={28}
                            color={colors.faint}
                          />
                        }
                      />
                    </View>
                    <Text style={[styles.productName, { color: colors.ink }]}>
                      {name}
                    </Text>
                    {price && (
                      <T numeric style={s.caption}>
                        {price}
                      </T>
                    )}
                    {reference && mixedMenu && (
                      <T style={s.caption}>Saved menu</T>
                    )}
                  </Tap>
                </MenuEntrance>
              );
            })}
          </View>
        )}
      </ScrollView>
    </FixedScreen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  grow: { flexGrow: 1 },
  section: { borderBottomWidth: StyleSheet.hairlineWidth },
  categoryRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    minHeight: 108,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  collageRow: { paddingVertical: 4 },
  categoryCopy: { flex: 1, gap: 4 },
  categoryName: { fontSize: 17, fontWeight: "600", letterSpacing: -0.4 },
  cafeName: { marginTop: 12, marginBottom: 12 },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    rowGap: 16,
    marginHorizontal: -8,
    paddingBottom: 20,
  },
  product: { width: "33.3333%", paddingHorizontal: 4 },
  photo: {
    width: "100%",
    aspectRatio: 1.12,
    maxHeight: 150,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  art: { width: "110%", height: "110%" },
  productName: {
    marginTop: 6,
    fontFamily: fontFamily("600"),
    fontSize: textSizes.secondary,
    lineHeight: 19,
    letterSpacing: -0.15,
  },
});

import { useLocalSearchParams } from "expo-router";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { assets } from "../../data/assets";
import { AssetImage, EmptyState, FixedScreen, T } from "../../components/ui";
import { money } from "../../lib/menu-options";
import { campusCafeStatus } from "../../lib/dining-locations";
import { dateLabel, displayName } from "../../lib/domain";
import {
  freshBytesMenuDate,
  freshBytesReferenceItems,
  freshBytesItemName,
} from "../../lib/fresh-bytes-menu";
import { useCampusNow } from "../../lib/use-campus-now";
import { useApp } from "../../state/AppProvider";
import { useTheme } from "../../state/ThemeProvider";

export default function FreshBytesItem() {
  const { item: id } = useLocalSearchParams<{ item: string }>();
  const item = freshBytesReferenceItems.find((entry) => entry.id === id);
  const { catalog } = useApp();
  const { s } = useTheme();
  const { bottom } = useSafeAreaInsets();
  const now = useCampusNow();
  const { closure, hours } = campusCafeStatus(catalog, "fresh-bytes", now);
  return (
    <FixedScreen back title="Fresh Bytes">
      <ScrollView
        contentContainerStyle={[s.inset, { paddingBottom: bottom + 24 }]}
      >
        {!item ? (
          <EmptyState
            title="Item Unavailable"
            text="This item is no longer in the saved menu."
          />
        ) : (
          <>
            <AssetImage
              source={assets[item.artwork]}
              style={{ width: "100%", height: 240 }}
              accessibilityLabel={`${displayName(item.name)}, illustrative image`}
            />
            <View style={{ gap: 12 }}>
              <T accessibilityRole="header" style={s.sectionTitle}>
                {displayName(freshBytesItemName(item.name))}
              </T>
              {freshBytesItemName(item.name) !== item.name && (
                <T style={s.caption}>
                  {item.name
                    .slice(
                      0,
                      item.name.length - freshBytesItemName(item.name).length,
                    )
                    .trim()}
                </T>
              )}
              <T numeric>{money(item.price)}</T>
              {!!item.description && <T>{item.description}</T>}
              {!!item.dietary_tags.length && (
                <T style={s.caption}>{item.dietary_tags.join(" · ")}</T>
              )}
              {hours?.open === false && (
                <T style={{ fontWeight: "600" }}>
                  {closure?.closure_message ?? hours.label}
                </T>
              )}
              <T style={s.caption}>
                Saved Bon Appétit menu ·{" "}
                {dateLabel(freshBytesMenuDate, {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
                . Prices and selection may change.
              </T>
              <T style={s.caption}>
                Illustrative image. Nutrition and allergen details aren’t
                available for this saved item.
              </T>
            </View>
          </>
        )}
      </ScrollView>
    </FixedScreen>
  );
}

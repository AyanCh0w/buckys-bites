import { useMemo } from "react";
import { View } from "react-native";
import { assets } from "../data/assets";
import { BAKERY_KEY } from "../lib/menu";
import { kitchenKey } from "../lib/theme";
import { useApp } from "../state/AppProvider";
import { foodArtwork } from "./Food";
import { BakeryThumbnail, useBakeryThumbnails } from "./bakery-thumbnail";

export function BakeryMenuArt({
  date,
  size = 96,
}: {
  date: string;
  size?: number;
}) {
  const { catalog } = useApp();
  const { picks } = useBakeryThumbnails();

  const pools = useMemo(() => {
    const stations = new Set(
      catalog.stations
        .filter((station) => kitchenKey(station.name) === BAKERY_KEY)
        .map((station) => station.id),
    );
    const services = new Set(
      catalog.services
        .filter(
          (service) =>
            service.status === "published" && service.service_date === date,
        )
        .map((service) => service.id),
    );
    const foods = new Map(catalog.foods.map((food) => [food.id, food]));
    const drinks = new Set<number | string>();
    const pastries = new Set<number | string>();
    const todayDrinks = new Set<number | string>();
    const todayPastries = new Set<number | string>();
    for (const offering of catalog.offerings) {
      if (!offering.is_listed || !stations.has(offering.station_id ?? ""))
        continue;
      const pastry = offering.menu_section === "Pastries";
      if (
        !pastry &&
        offering.menu_section !== "Hot Drinks" &&
        offering.menu_section !== "Cold Drinks"
      )
        continue;

      const food = foods.get(offering.food_version_id);
      const artwork = food && foodArtwork(catalog, food);
      if (artwork == null) continue;
      (pastry ? pastries : drinks).add(artwork);
      if (services.has(offering.menu_service_id))
        (pastry ? todayPastries : todayDrinks).add(artwork);
    }
    return [
      [...(todayDrinks.size ? todayDrinks : drinks)],
      [...(todayPastries.size ? todayPastries : pastries)],
    ];
  }, [catalog, date]);

  const [drink, pastry] = pools.map((pool) => picks.menu(pool)[0]);
  if (drink == null && pastry == null)
    return (
      <BakeryThumbnail source={assets["cafes/mission-bakery"]} size={size} />
    );

  return (
    <View
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: size,
        height: size,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <BakeryThumbnail
        source={drink}
        size={((pastry == null ? 76 : 61) * size) / 96}
        style={
          pastry == null
            ? undefined
            : { position: "absolute", left: 0, top: (13.5 * size) / 96 }
        }
        fallback={null}
      />
      <BakeryThumbnail
        source={pastry}
        size={((drink == null ? 76 : 54) * size) / 96}
        style={
          drink == null
            ? undefined
            : {
                position: "absolute",
                right: (4.5 * size) / 96,
                bottom: (8 * size) / 96,
              }
        }
        fallback={null}
      />
    </View>
  );
}

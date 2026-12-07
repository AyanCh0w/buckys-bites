import AccountPrompt from "../components/account-prompt";
import { useTheme } from "../state/ThemeProvider";
import { backOrReplace } from "../lib/navigation";
import React, { useRef, useState } from "react";
import { Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Redirect, useLocalSearchParams } from "expo-router";
import { useApp } from "../state/AppProvider";
import { Art, BackHeader, Button, Chip, Input, T } from "../components/ui";
import { AddFoodButton } from "../components/add-food-button";
import { MEALS, parseServings } from "../lib/food-log";
import { MenuOptions } from "../components/MenuOptions";
import { menuNutrition, menuNutritionNote } from "../lib/menu-nutrition";
import {
  canLogMenuFood,
  initialChoices,
  initialSize,
  validMenuSelection,
} from "../lib/menu-options";
import { FoodImage } from "../components/Food";
import {
  currentMeal,
  displayName,
  formatAmount,
  NUTRIENTS,
} from "../lib/domain";
import { isEstimatedNutrient } from "../lib/nutrition-display";
import { nutrientRainIcons } from "../lib/nutrient-rain";
import { NutrientAmount } from "../components/nutrient-display";
import { useHaptic } from "../lib/haptics";

export default function LogFood() {
  const { session } = useApp();
  const { food, edit, offering } = useLocalSearchParams<{
    food?: string;
    edit?: string;
    offering?: string;
  }>();
  if (!session) {
    if (edit || !food) return <Redirect href={edit ? "/nutrition" : "/menu"} />;
    return (
      <AccountPrompt
        inSheet={Platform.OS === "ios"}
        prompt="Sign in to log your food."
      />
    );
  }
  return (
    <FoodLogForm
      key={JSON.stringify([session.user.id, edit, food, offering])}
    />
  );
}

function FoodLogForm() {
  const insets = useSafeAreaInsets();
  const playHaptic = useHaptic();
  const { colors, s } = useTheme();
  const {
    food: foodId,
    meal,
    edit,
    offering: offeringId,
    size: requestedSize,
    choices: requestedChoices,
  } = useLocalSearchParams<{
    food?: string;
    meal?: string;
    edit?: string;
    offering?: string;
    size?: string;
    choices?: string;
  }>();
  const { catalog, data, addFood, updateLog, deleteLog, notify, resolveId } =
    useApp();
  const previous = data.logs.find((l) => edit && l.id === resolveId(edit));
  const food = edit
    ? previous?.food
    : catalog.foods.find((f) => f.id === foodId);
  const offering = catalog.offerings.find(
    (entry) => entry.id === offeringId && entry.food_version_id === food?.id,
  );
  const hasOptions = Boolean(
    offering?.modifier_groups?.length || offering?.serving_options?.length,
  );
  const [sizeOverride, setSize] = useState<string>();
  const [choiceOverride, setChoices] = useState<string[]>();
  const size = sizeOverride ?? initialSize(offering, requestedSize);
  const choices = choiceOverride ?? initialChoices(offering, requestedChoices);
  const valid =
    food && canLogMenuFood(food, offering) && (!offeringId || Boolean(offering)) &&
    validMenuSelection(offering, size, choices);
  const [portion, setPortion] = useState<string>();
  const portionText = portion ?? String(previous?.servings ?? 1);
  const servings = parseServings(portionText);
  const [defaultPeriod] = useState(() =>
    ["Breakfast", "Lunch", "Dinner", "Dessert", "Snack"].includes(meal ?? "")
      ? meal!
      : currentMeal(),
  );
  const [chosenPeriod, setPeriod] = useState<string>();
  const period = chosenPeriod ?? previous?.meal_label ?? defaultPeriod;
  const submitted = useRef(false);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [selectedReview, setSelectedReview] = useState<string | undefined>();
  if (!food)
    return (
      <>
        {Platform.OS !== "ios" && <BackHeader />}
        <T style={s.inset}>
          {edit
            ? "Food log unavailable."
            : "Choose a dish from the menu first."}
        </T>
      </>
    );
  const nutrition = previous
    ? food
    : menuNutrition(food, offering, catalog.components, size, choices);
  const nutritionNote =
    hasOptions || previous?.menu_selection
      ? menuNutritionNote(nutrition)
      : undefined;
  const history = data.history.filter(
    (h) => edit && h.log_id === resolveId(edit),
  );
  const reviews = data.reviews.filter(
    (r) => r.eating_id && history.some((h) => h.id === r.eating_id),
  );
  const submit = () => {
    if (submitted.current) return;
    submitted.current = true;
    setError("");
    try {
      if (servings == null)
        throw new Error(
          "Enter a portion greater than 0 and no more than 100 servings.",
        );
      if (previous) {
        updateLog(previous.id, servings, period);
        playHaptic("success");
        backOrReplace("/nutrition");
        notify("Food log updated");
      } else {
        const id = addFood(
          food,
          period,
          undefined,
          offering && hasOptions
            ? { offering_id: offering.id, size, choices }
            : undefined,
          servings,
        );
        playHaptic("addFood");
        backOrReplace("/nutrition");
        notify("Added to your food", {
          action: "Undo",
          actionHaptic: "release",
          onAction: () => deleteLog(id, undefined, true),
          nutrientRain: { logId: id, icons: nutrientRainIcons(nutrition) },
        });
      }
    } catch (e) {
      playHaptic("error");
      setError((e as Error).message);
      submitted.current = false;
    }
  };
  const form = (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ flex: 1, backgroundColor: colors.paper }}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      keyboardDismissMode="on-drag"
      contentContainerStyle={{ paddingBottom: 24 }}
    >
      {Platform.OS !== "ios" && (
        <BackHeader title={edit ? "Edit Your Food" : "A Bite for Your Day"} />
      )}
      <View style={[s.inset, { gap: 19, paddingTop: 10 }]}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 15 }}>
          <View>
            <FoodImage food={food} size={100} />
          </View>
          <View style={{ flex: 1 }}>
            <T
              style={{
                fontSize: 21,
                lineHeight: 27,
                fontWeight: "600",
                letterSpacing: -0.5,
              }}
            >
              {displayName(food.name)}
            </T>
            <T style={[s.caption, { marginTop: 6 }]}>
              {servings ?? "—"} {servings === 1 ? "serving" : "servings"}
              {previous?.menu_selection?.size ||
              size ||
              food.serving_description
                ? ` · ${previous?.menu_selection?.size ?? size ?? food.serving_description}`
                : ""}
            </T>
          </View>
        </View>
        {Boolean(previous?.menu_selection?.choices.length) && (
          <T style={s.body}>
            {previous?.menu_selection?.choices
              .map((choice) => displayName(choice.label))
              .join(" · ")}
          </T>
        )}
        <View>
          <T style={{ fontWeight: "600", marginBottom: 12 }}>Which Meal?</T>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8 }}
          >
            {MEALS.map((value) => (
              <Chip
                key={value}
                title={value}
                selected={period === value}
                onPress={() => setPeriod(value)}
              />
            ))}
          </ScrollView>
        </View>
        <View style={{ gap: 12 }}>
          <View style={[s.between, { gap: 12 }]}>
            <View style={{ flex: 1 }}>
              <T style={{ fontWeight: "600" }}>Your Portion</T>
              <T style={s.caption}>Number of servings you ate</T>
            </View>
            <Input
              value={portionText}
              onChangeText={(value) => {
                setPortion(value);
                setError("");
              }}
              keyboardType="decimal-pad"
              selectTextOnFocus
              accessibilityLabel="Number of servings"
              maxLength={8}
              style={{ width: 90, textAlign: "center" }}
            />
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {[0.5, 1, 1.5, 2].map((amount) => (
              <Chip
                key={amount}
                title={`${amount}×`}
                selected={servings === amount}
                onPress={() => {
                  setPortion(String(amount));
                  setError("");
                }}
              />
            ))}
          </View>
          {servings == null && (
            <T accessibilityRole="alert" style={{ color: colors.red }}>
              Enter a number greater than 0 and no more than 100.
            </T>
          )}
        </View>
        {!previous && offeringId && !offering && (
          <T accessibilityRole="alert" style={{ color: colors.red }}>
            These dish options have changed. Reopen the dish from the menu.
          </T>
        )}
        {!previous && offering && hasOptions && (
          <MenuOptions
            offering={offering}
            serviceDate={
              catalog.services.find(
                (service) => service.id === offering.menu_service_id,
              )?.service_date
            }
            selection={{
              size,
              choices,
              onSize: setSize,
              onChoices: setChoices,
            }}
          />
        )}
        <View style={{ gap: 12 }}>
          <T style={{ fontSize: 14 }}>
            Added to your nutrition
            {servings != null && servings !== 1
              ? ` · ${servings} servings logged`
              : ""}
          </T>
          <View style={{ flexDirection: "row", alignItems: "flex-start" }}>
            {NUTRIENTS.slice(0, 4).map((nutrient) => (
              <View
                key={nutrient.key}
                style={{ flex: 1, alignItems: "center", gap: 4 }}
              >
                <Art name={`icons/${nutrient.icon}`} size={32} />
                <NutrientAmount
                  value={formatAmount(
                    servings == null ? null : nutrition[nutrient.key],
                    servings ?? 1,
                    isEstimatedNutrient(nutrition, nutrient.factKey),
                  )}
                  unit={nutrient.unit}
                />
                <T style={s.caption}>{nutrient.label}</T>
              </View>
            ))}
          </View>
          {nutritionNote && <T style={s.caption}>{nutritionNote}</T>}
        </View>
        {Boolean(edit) && (
          <Button
            secondary
            title="Delete food log"
            onPress={() => setDeleting(true)}
          />
        )}
        {deleting && (
          <View style={[s.note, { gap: 12 }]}>
            <T style={{ fontWeight: "600" }}>Choose What to Remove</T>
            <T style={s.caption}>
              Deleting only the log preserves your review and your history of
              having eaten this dish.
            </T>
            {reviews.map((r) => (
              <Chip
                key={r.id}
                title={`Also delete ${r.stars}-star review`}
                selected={selectedReview === r.id}
                haptic={selectedReview === r.id ? "release" : "attach"}
                onPress={() =>
                  setSelectedReview(selectedReview === r.id ? undefined : r.id)
                }
              />
            ))}
            <Button
              title={
                selectedReview
                  ? "Delete log and selected review"
                  : "Delete log only"
              }
              haptic={false}
              onPress={() => {
                if (submitted.current) return;
                submitted.current = true;
                try {
                  deleteLog(edit!, selectedReview);
                  playHaptic("release");
                  backOrReplace("/nutrition");
                  notify("Food log deleted");
                } catch (e) {
                  playHaptic("error");
                  setError((e as Error).message);
                  submitted.current = false;
                }
              }}
            />
            <Button
              secondary
              title="Keep my log"
              haptic="release"
              onPress={() => {
                setDeleting(false);
                setSelectedReview(undefined);
              }}
            />
          </View>
        )}
      </View>
    </ScrollView>
  );
  return (
    <View style={{ flex: 1, backgroundColor: colors.paper }}>
      {form}
      {(!deleting || Boolean(error)) && (
        <View
          style={[
            s.inset,
            {
              flexShrink: 0,
              zIndex: 1,
              backgroundColor: colors.paper,
              gap: 8,
              paddingTop: 10,
              paddingBottom: Math.max(12, insets.bottom),
              borderTopWidth: 1,
              borderColor: colors.rule,
            },
          ]}
        >
          {Boolean(error) && (
            <T
              accessibilityRole="alert"
              style={{ color: colors.red, fontSize: 14 }}
            >
              {error}
            </T>
          )}
          {!deleting &&
            (edit ? (
              <Button
                title="Save changes"
                disabled={servings == null}
                onPress={submit}
                haptic={false}
              />
            ) : (
              <AddFoodButton
                title="I ate this · Add to my food"
                disabled={!valid || servings == null}
                onPress={submit}
                haptic={false}
              />
            ))}
        </View>
      )}
    </View>
  );
}

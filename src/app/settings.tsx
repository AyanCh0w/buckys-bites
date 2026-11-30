import { useTheme } from "../state/ThemeProvider";
import { backOrReplace } from "../lib/navigation";
import React, { useCallback, useRef, useState } from "react";
import {
  Linking,
  Platform,
  ScrollView,
  Share,
  Switch,
  View,
  useWindowDimensions,
} from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { Art, BackHeader, Button, Icon, Input, T, Tap } from "../components/ui";
import { useApp } from "../state/AppProvider";
import { useHaptic } from "../lib/haptics";

import { useGoalEstimateDraft } from "../state/GoalEstimateDraftProvider";
import { ACTIVE_STUDENT_GOALS, isDailyLimit } from "../lib/nutrition-goals";
import { NUTRIENTS } from "../lib/domain";
import type { Goals } from "../lib/types";
import { AVATARS, avatarId, type AvatarId } from "../lib/avatars";
import { Avatar } from "../components/Avatar";
import { HomeLayoutArt } from "../components/home-layout-art";
import { KarmaRankCustomizer } from "../components/karma-rank-customizer";
import { reviewerKarma } from "../lib/karma-ranks";
import { accountSession } from "../lib/account-auth";
import fontLicense from "../../assets/fonts/BDO-OFL.json";
import iconLicenses from "../../assets/fonts/icon-licenses.json";

const nutritionSections = {
  dietary: "Dietary Preferences",
  goals: "Nutritional Goals",
};

type PreferenceDraft = {
  name?: string;
  avatar?: AvatarId;
  showRankRing?: boolean;
  haptics?: boolean;
  goals?: Record<string, string>;
};

function SignOutButton() {
  const { session, signOut } = useApp();
  if (!session) return null;
  return (
    <Button
      secondary
      title="Sign out"
      onPress={() => {
        signOut();
        router.dismissTo("/");
      }}
    />
  );
}

export default function Settings() {
  const { profileStatus, refreshProfile, notify, userId } = useApp();
  const { section = "profile" } = useLocalSearchParams<{ section: string }>();
  const { s } = useTheme();
  const pendingSignIn = useRef<PreferenceDraft | undefined>(undefined);
  useFocusEffect(
    useCallback(() => {
      // The new editor has consumed the draft, or the guest canceled sign-in.
      if (!userId || profileStatus === "saved")
        pendingSignIn.current = undefined;
    }, [userId, profileStatus]),
  );
  if (
    userId &&
    profileStatus !== "saved" &&
    ["goals", "profile", "general", "dietary"].includes(section)
  ) {
    return (
      <View>
        <BackHeader />
        {profileStatus === "loading" ? (
          <T style={s.inset}>Loading preferences…</T>
        ) : (
          <View style={[s.inset, { gap: 12 }]}>
            <T>Your preferences couldn’t load.</T>
            <Button
              title="Try again"
              onPress={() =>
                refreshProfile().catch(() =>
                  notify("Couldn’t load your preferences."),
                )
              }
            />
            {section === "general" && <SignOutButton />}
          </View>
        )}
      </View>
    );
  }
  return (
    <SettingsForm
      key={`${userId}:${section}`}
      section={section}
      initialDraft={userId ? pendingSignIn.current : undefined}
      onSignIn={(draft) => {
        pendingSignIn.current = draft;
        router.push("/auth");
      }}
    />
  );
}
function SettingsForm({
  section,
  initialDraft,
  onSignIn,
}: {
  section: string;
  initialDraft?: PreferenceDraft;
  onSignIn: (draft: PreferenceDraft) => void;
}) {
  const { colors, s } = useTheme();
  const { setDraft } = useGoalEstimateDraft();
  const playHaptic = useHaptic();
  const {
    data,
    local,
    userId,
    backendAvailable,
    refreshAccount,
    saveProfile,
    saveMealPreferences,
    deleteMyAccount,
    session,
    setAuthorBlocked,
    notify,
  } = useApp();
  const { removed } = useLocalSearchParams<{ removed?: string }>();
  const appleAccount = Boolean(accountSession(session, "apple"));
  const [editedName, setName] = useState(initialDraft?.name);
  const [editedAvatar, setAvatar] = useState(initialDraft?.avatar);
  const [editedRankRing, setRankRing] = useState(initialDraft?.showRankRing);
  const showRankRing = editedRankRing ?? data.profile.show_rank_ring === true;
  const karma = reviewerKarma(data.reviews, userId);
  const name = editedName ?? data.profile.display_name;
  const avatar = editedAvatar ?? avatarId(data.profile.avatar_id);
  const { width } = useWindowDimensions();
  const [editedGoals, setGoals] = useState(initialDraft?.goals);
  const goals = {
    ...Object.fromEntries(
      Object.entries(data.profile.goals).map(([key, value]) => [
        key,
        String(value),
      ]),
    ),
    ...editedGoals,
  };
  const [dietary, setDietary] = useState(data.profile.dietary);
  const [editedHaptics, setHaptics] = useState(initialDraft?.haptics);
  const haptics = editedHaptics ?? data.profile.haptics;
  const [deleting, setDeleting] = useState(false);
  const [showFontLicense, setShowFontLicense] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const title =
    (
      {
        profile: "Customize Profile",
        nutrition: "Nutrition Settings",
        ...nutritionSections,
        privacy: "Privacy & Your Data",
        about: "About Bucky’s Bites",
      } as Record<string, string>
    )[section] ?? "Settings";
  const save = async () => {
    if (saving) return;
    setError("");
    setSaving(true);
    try {
      if (section === "dietary") {
        await saveMealPreferences(dietary);
        playHaptic("success");
        notify("Dietary preferences saved");
        backOrReplace("/nutrition");
        return;
      }
      if (section === "goals") {
        const parsed: Goals = {};
        for (const n of NUTRIENTS) {
          const raw = goals[n.key]?.trim();
          if (!raw) continue;
          const value = Number(raw);
          if (!Number.isFinite(value) || value <= 0 || value > 100000)
            throw new Error("Goals must be positive numbers, or left blank.");
          parsed[n.key] = value;
        }
        await saveProfile({ goals: parsed });
      } else if (section === "general") {
        await saveProfile({ haptics });
      } else {
        await saveProfile({
          display_name: name,
          avatar_id: avatar,
          show_rank_ring: showRankRing,
        });
      }
      if (section !== "general" || haptics) playHaptic("success");
      notify("Preferences saved");
      backOrReplace(section === "goals" ? "/nutrition" : "/me");
    } catch (e) {
      playHaptic("error");
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };
  const exportData = async () => {
    const text = JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        mode: local ? "profile-preview" : "account",
        ...data,
        reviews: data.reviews.filter((r) => r.user_id === userId),
      },
      null,
      2,
    );
    if (Platform.OS === "web") {
      const url = URL.createObjectURL(
        new Blob([text], { type: "application/json" }),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = "buckys-bites-data.json";
      a.click();
      URL.revokeObjectURL(url);
    } else await Share.share({ title: "My Bucky’s Bites data", message: text });
  };
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      automaticallyAdjustKeyboardInsets
      style={{ backgroundColor: colors.paper }}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive"
      contentContainerStyle={{ paddingBottom: 50 }}
    >
      <BackHeader />
      <View style={[s.inset, { gap: 21, paddingTop: 14 }]}>
        <T style={s.title}>{title}</T>
        {section === "nutrition" && (
          <View>
            {Object.entries(nutritionSections).map(([key, label]) => (
              <Tap
                key={key}
                padding="row"
                accessibilityLabel={label}
                onPress={() =>
                  router.push({
                    pathname: "/settings",
                    params: { section: key },
                  })
                }
              >
                <View style={[s.row, s.between]}>
                  <T style={s.body}>{label}</T>
                  <Icon name="chevron-forward" size={17} color={colors.muted} />
                </View>
              </Tap>
            ))}
          </View>
        )}
        {section === "profile" && (
          <>
            <View style={{ alignItems: "center" }}>
              <Avatar
                value={avatar}
                size={104}
                karma={karma}
                showRankRing={showRankRing}
              />
            </View>
            <View
              accessibilityRole="radiogroup"
              accessibilityLabel="Profile picture"
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                justifyContent: "space-between",
                rowGap: 16,
              }}
            >
              {AVATARS.map((option) => (
                <Tap
                  key={option.id}
                  padding="card"
                  style={{ width: "23%" }}
                  accessibilityRole="radio"
                  accessibilityLabel={`${option.label} Bucky`}
                  accessibilityState={{ checked: avatar === option.id }}
                  disabled={saving}
                  haptic={avatar === option.id ? false : "select"}
                  onPress={() => setAvatar(option.id)}
                >
                  <View style={{ alignItems: "center", gap: 4 }}>
                    <Avatar
                      value={option.id}
                      size={Math.min(
                        68,
                        (Math.min(width, 520) - 48) * 0.23 - 16,
                      )}
                    />
                    <View style={{ position: "absolute", right: 0, top: 46 }}>
                      {avatar === option.id && (
                        <Icon
                          name="checkmark-circle"
                          color={colors.accent}
                          size={19}
                        />
                      )}
                    </View>
                    <T
                      style={[
                        s.caption,
                        {
                          color:
                            avatar === option.id ? colors.accent : colors.muted,
                        },
                      ]}
                    >
                      {option.label}
                    </T>
                  </View>
                </Tap>
              ))}
            </View>
            <T style={s.caption}>
              Your name and picture appear with your reviews.
            </T>
            <Input
              value={name}
              onChangeText={setName}
              editable={!saving}
              maxLength={40}
              accessibilityLabel="Public display name"
              placeholder="Display name"
            />
            <KarmaRankCustomizer
              karma={karma}
              avatar={avatar}
              showRing={showRankRing}
              onShowRingChange={setRankRing}
              disabled={saving}
              status={
                backendAvailable === null
                  ? "loading"
                  : backendAvailable
                    ? "ready"
                    : "error"
              }
              onRetry={() =>
                refreshAccount().catch(() =>
                  notify("Couldn’t load your karma. Try again."),
                )
              }
            />
          </>
        )}
        {section === "general" && (
          <>
            <Tap
              padding="row"
              accessibilityLabel="Customize homepage widgets"
              onPress={() => router.push("/customize-home")}
            >
              <View style={[s.row, s.inline, { gap: 14 }]}>
                <HomeLayoutArt />
                <View style={{ flex: 1 }}>
                  <T>Your homepage</T>
                  <T style={s.caption}>Choose and arrange your widgets</T>
                </View>
                <Icon name="chevron-forward" size={17} color={colors.muted} />
              </View>
            </Tap>
            <View style={[s.row, s.between]}>
              <View style={{ flex: 1 }}>
                <T>Gentle haptics</T>
                <T style={s.caption}>
                  Feel taps as you browse, customize a dish, and log a meal.
                </T>
              </View>
              <Switch
                value={haptics}
                onValueChange={setHaptics}
                trackColor={{ true: colors.accent }}
                accessibilityLabel="Gentle haptics"
              />
            </View>
            <Button
              secondary
              title="Replay onboarding"
              onPress={() =>
                router.push({
                  pathname: "/onboarding",
                  params: { replay: "1" },
                })
              }
            />
            <T style={s.caption}>
              The app follows your device’s appearance, text-size,
              reduced-motion, and reduced-transparency settings.
            </T>
          </>
        )}
        {section === "goals" && (
          <>
            <Tap
              padding="none"
              highlightRadius={18}
              onPress={() => {
                setDraft({ goals, onApplied: () => setGoals(undefined) });
                router.push("/goal-estimate");
              }}
              accessibilityLabel="Estimate from my measurements"
              contentStyle={{
                flexDirection: "row",
                alignItems: "center",
                gap: 14,
                padding: 16,
                backgroundColor: colors.accentLight,
                borderRadius: 18,
                borderCurve: "continuous",
              }}
            >
              <Icon name="options-outline" size={23} color={colors.accent} />
              <View style={{ flex: 1, gap: 3 }}>
                <T style={{ fontWeight: "600" }}>Make It Personal</T>
                <T style={s.caption}>Estimate from your measurements</T>
              </View>
              <Icon name="chevron-forward" size={17} color={colors.accent} />
            </Tap>
            <T style={s.caption}>
              The active student preset starts at{" "}
              {ACTIVE_STUDENT_GOALS.calories_kcal?.toLocaleString()} calories
              and {ACTIVE_STUDENT_GOALS.protein_g} g of protein a day. Your
              needs can change with growth and training.
            </T>
            {NUTRIENTS.map((n) => (
              <View
                key={n.key}
                style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
              >
                <Art name={`icons/${n.icon}`} size={32} />
                <View style={{ flex: 1 }}>
                  <T style={{ fontSize: 15 }}>{n.label}</T>
                  <T style={s.caption}>
                    {isDailyLimit(n.key) ? "Daily limit" : "Daily goal"} ·{" "}
                    {n.unit}
                  </T>
                </View>
                <Input
                  value={goals[n.key] ?? ""}
                  onChangeText={(value) =>
                    setGoals((g) => ({ ...g, [n.key]: value }))
                  }
                  keyboardType="decimal-pad"
                  placeholder="Optional"
                  accessibilityLabel={`${n.label} daily ${isDailyLimit(n.key) ? "limit" : "goal"}`}
                  style={{ width: 125, textAlign: "right" }}
                />
              </View>
            ))}
            <T style={s.caption}>
              Leave a field blank to track it without a target.
            </T>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              <Tap
                onPress={() => {
                  setGoals(
                    Object.fromEntries(
                      NUTRIENTS.map(({ key }) => [
                        key,
                        String(ACTIVE_STUDENT_GOALS[key] ?? ""),
                      ]),
                    ),
                  );
                  setError("");
                }}
              >
                <T style={s.link}>Use active student goals</T>
              </Tap>
            </View>
          </>
        )}
        {section === "dietary" && (
          <>
            <T style={s.body}>Show meals</T>
            {["All meals", "Vegetarian", "Vegan"].map((label) => {
              const selected =
                label === "All meals"
                  ? !dietary.length
                  : dietary.includes(label);
              return (
                <Tap
                  key={label}
                  padding="row"
                  style={{ marginHorizontal: -12 }}
                  onPress={() =>
                    setDietary(label === "All meals" ? [] : [label])
                  }
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  haptic={selected ? false : "select"}
                  accessibilityLabel={label}
                >
                  <View style={[s.row, s.inline, { gap: 18 }]}>
                    {label === "All meals" ? (
                      <Icon
                        name="restaurant-outline"
                        sf="fork.knife"
                        size={30}
                      />
                    ) : (
                      <Art name={"icons/" + label.toLowerCase()} size={44} />
                    )}
                    <T style={{ flex: 1, fontSize: 18 }}>{label}</T>
                    {selected && (
                      <Icon
                        name="checkmark"
                        sf="checkmark"
                        color={colors.accent}
                      />
                    )}
                  </View>
                </Tap>
              );
            })}
          </>
        )}
        {["profile", "general", "goals", "dietary"].includes(section) && (
          <>
            {Boolean(error) && (
              <T accessibilityRole="alert" style={{ color: colors.red }}>
                {error}
              </T>
            )}
            {userId || section === "dietary" ? (
              <Button
                title={saving ? "Saving…" : "Save preferences"}
                disabled={saving}
                haptic={false}
                onPress={save}
              />
            ) : (
              <Button
                title="Sign in"
                onPress={() =>
                  onSignIn({
                    name: editedName,
                    avatar: editedAvatar,
                    showRankRing: editedRankRing,
                    haptics: editedHaptics,
                    goals: editedGoals,
                  })
                }
              />
            )}
          </>
        )}
        {section === "general" && <SignOutButton />}
        {section === "privacy" && (
          <>
            {removed && !session && (
              <View style={[s.note, { gap: 8 }]}>
                <T accessibilityRole="header">Your account has been deleted.</T>
                {removed === "apple" && (
                  <>
                    <T>
                      To remove the Apple authorization, open Settings, tap your
                      name, then Sign in with Apple. Choose Bucky’s Bites and
                      tap Delete.
                    </T>
                    <Button
                      secondary
                      title="Apple’s instructions"
                      onPress={() =>
                        void Linking.openURL(
                          "https://support.apple.com/en-us/102571",
                        )
                      }
                    />
                  </>
                )}
              </View>
            )}
            <T style={s.sectionTitle}>How Your Data Is Stored</T>
            <T style={s.body}>
              Your meals are stored online in Supabase with your account, dish,
              portion, meal period, and eating time. Nutrition is calculated
              from the dish’s shared recipe information rather than stored as
              separate personal nutrient totals.
            </T>
            <T style={s.body}>
              Public reviews show your display name, karma, score, optional
              text, day eaten, and meal. Votes affect review helpfulness and
              author karma. Deleting a food log never deletes a review unless
              you choose that option.
            </T>
            <T style={s.body}>
              The app developer can access meal logs and ratings to operate the
              service and build a usage dashboard. Other students cannot see
              your food logs, portions, or goals. Account access is protected,
              and iOS sessions use Secure Store.
            </T>
            <T style={s.sectionTitle}>Eating History</T>
            <T style={s.body}>
              When you delete a log, a minimal record of the dish and eating
              time preserves review and voting eligibility. Deleting your
              account removes that history too.
            </T>
            <Button
              secondary
              title="Read the privacy policy"
              onPress={() => void Linking.openURL("https://bucky.eat/privacy/")}
            />
            {!!data.blockedAuthors?.length && (
              <View style={{ gap: 8 }}>
                <T style={s.sectionTitle}>Blocked authors</T>
                {data.blockedAuthors.map((author) => (
                  <Button
                    key={author.blocked_user_id}
                    secondary
                    title={`Unblock ${author.display_name}`}
                    onPress={() => {
                      void setAuthorBlocked(author, false)
                        .then(() => notify("Author unblocked"))
                        .catch(() => {});
                    }}
                  />
                ))}
              </View>
            )}
            {userId && !local && (
              <>
                <Button
                  secondary
                  title="Export my data"
                  onPress={() => exportData().catch((e) => notify(e.message))}
                />
                <Button
                  secondary
                  title="Delete account"
                  onPress={() => {
                    setError("");
                    setDeleting(true);
                  }}
                />
              </>
            )}
            {deleting && (
              <View style={[s.note, { gap: 12 }]}>
                <T style={{ fontWeight: "600" }}>
                  Permanently delete your account?
                </T>
                <T style={s.caption}>
                  This removes your account, meals, reviews, votes, and
                  preferences. Type DELETE to confirm. This action is permanent.
                </T>
                <Input
                  value={confirm}
                  onChangeText={setConfirm}
                  accessibilityLabel="Type DELETE to confirm"
                  autoCapitalize="characters"
                />
                <Button
                  title="Permanently delete account"
                  testID="confirm-delete-account"
                  loading={saving}
                  haptic={false}
                  disabled={saving || confirm !== "DELETE"}
                  onPress={async () => {
                    if (saving) return;
                    setSaving(true);
                    setError("");
                    try {
                      await deleteMyAccount();
                      playHaptic("success");
                      router.replace({
                        pathname: "/settings",
                        params: {
                          section: "privacy",
                          removed: appleAccount ? "apple" : "account",
                        },
                      });
                    } catch (e) {
                      playHaptic("error");
                      setError((e as Error).message);
                      setSaving(false);
                    }
                  }}
                />
                <Button
                  secondary
                  title="Cancel"
                  disabled={saving}
                  onPress={() => {
                    setDeleting(false);
                    setConfirm("");
                    setError("");
                  }}
                />
                {Boolean(error) && <T style={{ color: colors.red }}>{error}</T>}
              </View>
            )}
          </>
        )}
        {section === "about" && (
          <>
            <T style={s.body}>
              Bucky’s Bites helps Santa Clara students find campus food,
              understand published nutrition, and share useful reviews. It is an
              independent student app. Bucky’s Bites is not affiliated with,
              endorsed by, or operated by Santa Clara University.
            </T>
            <T style={s.sectionTitle}>About the Menu</T>
            <T style={s.body}>
              Menus, serving sizes, labels, and ingredients come from SCU
              Dining. Food and Bucky images are generated illustrations. Menu
              listings do not guarantee stock, and images may differ from the
              food served.
            </T>
            <Button
              secondary
              title="Open SCU Dining"
              onPress={() =>
                Linking.openURL("https://scudining.cafebonappetit.com/")
              }
            />
            <T style={s.sectionTitle}>Community Terms</T>
            <T style={s.body}>
              Review only food you’ve eaten. Be useful, honest, and respectful.
              Don’t post harassment, spam, personal information, or claims of
              allergy safety. Open Review options to report a review or block
              its author. Moderators can hide reviews and suspend accounts.
            </T>
            <Button
              secondary
              title="App support"
              onPress={() => void Linking.openURL("https://bucky.eat/support/")}
            />
            <T style={s.body}>
              One new review per dish every rolling seven days, with an eating
              record within 72 hours. Star edits also require a recent meal.
              Your latest remaining score contributes to the average. Helpful
              votes add karma; downvotes subtract it. Removed votes and deleted
              reviews no longer count.
            </T>
            <T style={s.caption}>Version 1.0 · Initial campus release</T>
            <Button
              secondary
              title={
                showFontLicense
                  ? "Hide font and icon licenses"
                  : "Font and icon licenses"
              }
              onPress={() => setShowFontLicense(!showFontLicense)}
            />
            {showFontLicense && (
              <T selectable style={s.caption}>
                {fontLicense + "\n\n" + iconLicenses}
              </T>
            )}
          </>
        )}
      </View>
    </ScrollView>
  );
}

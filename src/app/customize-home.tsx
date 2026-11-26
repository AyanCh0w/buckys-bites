import { useEffect, useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import {
  Art,
  Button,
  FixedScreen,
  Icon,
  IconButton,
  T,
  Tap,
} from "../components/ui";
import { HomeLayoutArt } from "../components/home-layout-art";
import { AddFoodArt } from "../components/add-food-button";
import {
  HOME_WIDGETS,
  defaultHomeLayout,
  moveHomeWidget,
  normalizeHomeLayout,
  toggleHomeWidget,
  type HomeLayout,
} from "../lib/home-layout";
import { backOrReplace } from "../lib/navigation";
import { useHaptic } from "../lib/haptics";
import { useApp } from "../state/AppProvider";
import { useTheme } from "../state/ThemeProvider";

export default function CustomizeHome() {
  const { userId, data, homeLayoutStatus, refreshProfile, notify } = useApp();
  const { s } = useTheme();
  if (homeLayoutStatus !== "saved")
    return (
      <FixedScreen back title="Your Homepage">
        <View style={[s.inset, { gap: 16 }]}>
          <T>
            {homeLayoutStatus === "loading"
              ? "Loading your homepage…"
              : "Your saved layout couldn’t load."}
          </T>
          {homeLayoutStatus === "error" && (
            <Button
              title="Try again"
              onPress={() => {
                void refreshProfile().catch(() =>
                  notify("Couldn’t load your homepage."),
                );
              }}
            />
          )}
        </View>
      </FixedScreen>
    );
  return (
    <HomeEditor
      key={userId ?? "guest"}
      initial={normalizeHomeLayout(data.profile.home_layout)}
    />
  );
}

function HomeEditor({ initial }: { initial: HomeLayout }) {
  const { colors, s } = useTheme();
  const { saveHomeLayout, session, notify } = useApp();
  const playHaptic = useHaptic();
  const [baseline] = useState(initial);
  const [layout, setLayout] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const submitting = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const visible = layout.filter((widget) => widget.enabled);
  const hidden = layout.filter((widget) => !widget.enabled);
  const dirty = JSON.stringify(layout) !== JSON.stringify(baseline);
  const change = (next: HomeLayout) => {
    setLayout(next);
    setError("");
  };
  const save = async () => {
    if (submitting.current) return;
    if (!dirty) {
      backOrReplace("/");
      return;
    }
    submitting.current = true;
    setSaving(true);
    setError("");
    try {
      await saveHomeLayout(layout);
      if (!mounted.current) return;
      playHaptic("success");
      backOrReplace("/");
      notify("Homepage saved");
    } catch (error) {
      if (mounted.current)
        setError(
          error instanceof Error
            ? error.message
            : "Couldn’t save. Your changes are still here.",
        );
    } finally {
      submitting.current = false;
      if (mounted.current) setSaving(false);
    }
  };
  return (
    <FixedScreen back title="Your Homepage">
      <ScrollView
        style={{ flex: 1 }}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[
          s.inset,
          { gap: 24, paddingTop: 12, paddingBottom: 24 },
        ]}
      >
        <View style={[s.inline, { gap: 16 }]}>
          <HomeLayoutArt size={48} />
          <View style={{ flex: 1, gap: 4 }}>
            <T style={s.sectionTitle}>Make room for your favorites.</T>
            <T style={s.caption}>
              Choose your widgets, then use the arrows to put them in order.
            </T>
          </View>
        </View>
        <View style={{ gap: 4 }}>
          <T accessibilityRole="header" style={s.eyebrow}>
            On your home · {visible.length}
          </T>
          {!visible.length && (
            <T style={[s.body, { paddingVertical: 16 }]}>
              A clean slate. Add a widget below, or keep your home simple.
            </T>
          )}
          {visible.map((widget, index) => {
            const info = HOME_WIDGETS.find((entry) => entry.id === widget.id)!;
            return (
              <View
                key={widget.id}
                testID={`home-widget-${widget.id}`}
                style={{
                  paddingVertical: 12,
                  borderBottomWidth: 1,
                  borderColor: colors.rule,
                  gap: 4,
                }}
              >
                <View style={[s.inline, { gap: 12 }]}>
                  {widget.id === "add" ? (
                    <AddFoodArt />
                  ) : (
                    <Art name={info.art} size={44} />
                  )}
                  <View style={{ flex: 1, gap: 2 }}>
                    <T style={{ fontWeight: "600" }}>{info.title}</T>
                    <T style={s.caption}>{info.description}</T>
                  </View>
                  <T numeric style={s.caption}>
                    {index + 1}
                  </T>
                </View>
                <View
                  style={[s.between, { paddingLeft: 48, flexWrap: "wrap" }]}
                >
                  <Tap
                    padding="row"
                    disabled={saving}
                    haptic="release"
                    accessibilityLabel={`Hide ${info.title}`}
                    onPress={() => change(toggleHomeWidget(layout, widget.id))}
                  >
                    <T style={s.link}>Hide widget</T>
                  </Tap>
                  <View style={s.inline}>
                    <IconButton
                      name="arrow-up"
                      label={`Move ${info.title} up`}
                      disabled={saving || index === 0}
                      haptic="select"
                      onPress={() =>
                        change(moveHomeWidget(layout, widget.id, -1))
                      }
                    />
                    <IconButton
                      name="arrow-down"
                      label={`Move ${info.title} down`}
                      disabled={saving || index === visible.length - 1}
                      haptic="select"
                      onPress={() =>
                        change(moveHomeWidget(layout, widget.id, 1))
                      }
                    />
                  </View>
                </View>
              </View>
            );
          })}
        </View>
        {hidden.length > 0 && (
          <View style={{ gap: 8 }}>
            <T accessibilityRole="header" style={s.eyebrow}>
              More for your home
            </T>
            {hidden.map((widget) => {
              const info = HOME_WIDGETS.find(
                (entry) => entry.id === widget.id,
              )!;
              return (
                <Tap
                  key={widget.id}
                  padding="row"
                  style={{ marginHorizontal: -12 }}
                  disabled={saving}
                  haptic="attach"
                  accessibilityLabel={`Add ${info.title} widget`}
                  onPress={() => change(toggleHomeWidget(layout, widget.id))}
                >
                  <View style={[s.inline, { gap: 12 }]}>
                    {widget.id === "add" ? (
                      <AddFoodArt />
                    ) : (
                      <Art name={info.art} size={44} />
                    )}
                    <View style={{ flex: 1, gap: 2 }}>
                      <T style={{ fontWeight: "600" }}>{info.title}</T>
                      <T style={s.caption}>{info.description}</T>
                    </View>
                    <Icon name="add" color={colors.accent} />
                  </View>
                </Tap>
              );
            })}
          </View>
        )}
        <T style={s.caption}>
          Widgets with no dishes to show will wait quietly until something is
          available.{" "}
          {session
            ? "Your layout is saved to your account."
            : "Your layout is saved on this device."}
        </T>
        <Tap
          disabled={
            saving ||
            JSON.stringify(layout) === JSON.stringify(defaultHomeLayout())
          }
          onPress={() => change(defaultHomeLayout())}
          accessibilityLabel="Restore default homepage"
          style={{ alignSelf: "flex-start", marginLeft: -8 }}
        >
          <T style={s.link}>Restore default layout</T>
        </Tap>
      </ScrollView>
      <View
        style={[
          s.inset,
          {
            paddingVertical: 12,
            gap: 8,
            borderTopWidth: 1,
            borderColor: colors.rule,
          },
        ]}
      >
        {!!error && (
          <T accessibilityRole="alert" style={{ color: colors.red }}>
            {error}
          </T>
        )}
        <Button
          title={saving ? "Saving homepage…" : dirty ? "Save homepage" : "Done"}
          loading={saving}
          haptic={false}
          onPress={() => {
            void save();
          }}
        />
      </View>
    </FixedScreen>
  );
}

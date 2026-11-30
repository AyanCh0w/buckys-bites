import { useState } from "react";
import { View } from "react-native";
import { Host, Switch } from "@expo/ui";
import {
  KARMA_RANKS,
  karmaProgress,
  type KarmaRankId,
} from "../lib/karma-ranks";
import { useTheme } from "../state/ThemeProvider";
import { Avatar } from "./Avatar";
import { RankEmblem } from "./rank-art";
import { Button, Icon, T, Tap } from "./ui";

export function KarmaRankCustomizer({
  karma,
  avatar,
  showRing,
  onShowRingChange,
  disabled = false,
  status,
  onRetry,
}: {
  karma: number;
  avatar: string;
  showRing: boolean;
  onShowRingChange: (value: boolean) => void;
  disabled?: boolean;
  status: "loading" | "ready" | "error";
  onRetry: () => Promise<void>;
}) {
  const { colors, scheme, s } = useTheme();
  const { rank, nextRank, remaining, progress } = karmaProgress(karma);
  const [previewId, setPreviewId] = useState<KarmaRankId | null>(null);
  const [retrying, setRetrying] = useState(false);
  const preview =
    KARMA_RANKS.find((tier) => tier.id === previewId) ?? rank ?? KARMA_RANKS[0];
  const previewLocked = karma < preview.minimum;
  if (status !== "ready") {
    return (
      <View style={{ gap: 12, marginTop: 8 }}>
        <T
          accessibilityRole="header"
          style={{ fontSize: 22, fontWeight: "700" }}
        >
          Karma ranks
        </T>
        <T
          style={s.caption}
          accessibilityRole={status === "error" ? "alert" : undefined}
        >
          {status === "loading" || retrying
            ? "Loading your rank…"
            : "Your karma couldn’t load. Try again to see your rank and rings."}
        </T>
        {status === "error" && (
          <Button
            secondary
            title={retrying ? "Loading…" : "Retry karma"}
            disabled={retrying}
            onPress={async () => {
              setRetrying(true);
              try {
                await onRetry();
              } finally {
                setRetrying(false);
              }
            }}
          />
        )}
      </View>
    );
  }
  return (
    <View style={{ gap: 14, marginTop: 8 }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "baseline",
          justifyContent: "space-between",
          gap: 12,
          flexWrap: "wrap",
        }}
      >
        <T
          accessibilityRole="header"
          style={{ fontSize: 22, fontWeight: "700" }}
        >
          Karma ranks
        </T>
        <T numeric selectable style={s.caption}>
          {karma} karma
        </T>
      </View>

      <View
        style={{
          padding: 20,
          gap: 18,
          backgroundColor: colors.canvas,
          borderRadius: 22,
          borderCurve: "continuous",
          overflow: "hidden",
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
          <View
            style={{
              width: 62,
              height: 66,
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            {rank ? (
              <RankEmblem rank={rank} size={62} />
            ) : (
              <Icon
                name="shield-outline"
                sf="shield"
                size={44}
                color={colors.muted}
              />
            )}
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <T style={{ color: colors.muted, fontSize: 12, letterSpacing: 1.8 }}>
              YOUR RANK
            </T>
            <T
              selectable
              style={{
                color: colors.ink,
                fontSize: 28,
                fontWeight: "700",
              }}
            >
              {rank?.name ?? "Unranked"}
            </T>
            <T style={{ color: colors.muted, fontSize: 14 }}>
              {rank
                ? `Tier ${KARMA_RANKS.indexOf(rank) + 1} of 5`
                : "Your climb starts here"}
            </T>
          </View>
        </View>
        <View style={{ gap: 8 }}>
          <View
            accessibilityRole="progressbar"
            accessibilityLabel={
              nextRank ? `Progress to ${nextRank.name}` : "All ranks unlocked"
            }
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress * 100)}
            aria-valuetext={
              nextRank
                ? `${karma} karma. ${remaining} more to ${nextRank.name}.`
                : `${karma} karma. Diamond, highest rank reached.`
            }
            style={{
              height: 8,
              borderRadius: 4,
              backgroundColor: colors.chartEmpty,
              overflow: "hidden",
            }}
          >
            <View
              style={{
                width: `${progress * 100}%`,
                height: "100%",
                borderRadius: 4,
                backgroundColor: colors.accent,
              }}
            />
          </View>
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              gap: 8,
              flexWrap: "wrap",
            }}
          >
            <T style={{ color: colors.ink, fontSize: 14 }}>
              {nextRank
                ? `${remaining} karma to ${nextRank.name}`
                : "Highest rank reached"}
            </T>
            <T numeric style={{ color: colors.muted, fontSize: 14 }}>
              {nextRank ? `${karma} / ${nextRank.minimum}` : "5 / 5 unlocked"}
            </T>
          </View>
        </View>
      </View>

      <View
        style={{
          backgroundColor: colors.canvas,
          padding: 16,
          borderRadius: 18,
          borderCurve: "continuous",
          gap: 8,
        }}
      >
        <Host
          colorScheme={scheme}
          seedColor={colors.action}
          ignoreSafeArea="all"
          matchContents={{ vertical: true }}
          style={{ width: "100%" }}
        >
          <Switch
            label="Show my rank ring"
            value={showRing}
            onValueChange={onShowRingChange}
            disabled={disabled}
            testID="show-rank-ring"
          />
        </Host>
        <T style={s.caption}>
          {rank
            ? "Display your current rank around your profile picture and beside your reviews. It updates as your karma changes."
            : "Your ring will appear when you reach 5 karma. You can turn it on now."}
        </T>
      </View>

      <View
        style={{
          gap: 12,
          padding: 18,
          backgroundColor: colors.canvas,
          borderRadius: 22,
          borderCurve: "continuous",
        }}
      >
        <T
          accessibilityRole="header"
          style={{ color: colors.ink, fontSize: 17, fontWeight: "600" }}
        >
          Rank ladder
        </T>
        <View
          testID="rank-ring-preview"
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 16,
            padding: 14,
            borderRadius: 16,
            backgroundColor: colors.surface,
          }}
        >
          <Avatar
            value={avatar}
            size={74}
            karma={preview.minimum}
            showRankRing
          />
          <View style={{ flex: 1, gap: 3 }}>
            <T style={{ color: colors.muted, fontSize: 12, letterSpacing: 1.4 }}>
              RING PREVIEW
            </T>
            <T style={{ color: colors.ink, fontWeight: "600" }}>
              {preview.name}
            </T>
            <T style={{ color: colors.muted, fontSize: 14 }}>
              {previewLocked
                ? `Unlocks at ${preview.minimum} karma`
                : preview.id === rank?.id
                  ? "Your current rank"
                  : "Unlocked"}
            </T>
          </View>
        </View>
        <View style={{ gap: 4 }}>
          {KARMA_RANKS.map((tier) => {
            const current = tier.id === rank?.id;
            const unlocked = karma >= tier.minimum;
            const selected = tier.id === preview.id;
            return (
              <Tap
                key={tier.id}
                padding="none"
                highlightRadius={14}
                accessibilityLabel={`Preview ${tier.name} ring. ${tier.minimum} karma. ${current ? "Current rank" : unlocked ? "Unlocked" : "Locked"}.`}
                accessibilityState={{ selected }}
                haptic="select"
                onPress={() => setPreviewId(tier.id)}
                contentStyle={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  paddingVertical: 10,
                  paddingHorizontal: 10,
                  borderRadius: 14,
                  borderWidth: 1,
                  borderColor: selected ? colors.accent : "transparent",
                  backgroundColor: selected ? colors.selected : "transparent",
                }}
              >
                <RankEmblem rank={tier} size={42} />
                <View style={{ flex: 1, gap: 1 }}>
                  <T style={{ color: colors.ink, fontWeight: "600" }}>
                    {tier.name}
                  </T>
                  <T style={{ color: colors.muted, fontSize: 14 }}>
                    {current
                      ? "Current rank"
                      : unlocked
                        ? "Unlocked"
                        : "Locked"}
                  </T>
                </View>
                <View style={{ alignItems: "flex-end", gap: 2 }}>
                  <T numeric style={{ color: colors.ink, fontSize: 14 }}>
                    {tier.minimum} karma
                  </T>
                  <Icon
                    name={
                      current
                        ? "checkmark-circle"
                        : unlocked
                          ? "checkmark"
                          : "lock-closed-outline"
                    }
                    sf={
                      current
                        ? "checkmark.circle.fill"
                        : unlocked
                          ? "checkmark"
                          : "lock"
                    }
                    size={14}
                    color={current ? colors.accent : colors.muted}
                  />
                </View>
              </Tap>
            );
          })}
        </View>
      </View>
      <T style={s.caption}>
        Helpful votes on your written reviews earn karma. Downvotes and removed
        votes can lower it. Your ring always matches your current rank; previews
        don’t change it.
      </T>
    </View>
  );
}

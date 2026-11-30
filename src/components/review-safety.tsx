import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import type { Review } from "../lib/types";
import { useApp } from "../state/AppProvider";
import { useTheme } from "../state/ThemeProvider";
import ChoiceMenu from "./ChoiceMenu";
import { Button, Input, T } from "./ui";

export function ReviewSafety({ review }: { review: Review }) {
  const { userId, session, report, setAuthorBlocked, notify } = useApp();
  const { s } = useTheme();
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState("");
  const [sending, setSending] = useState(false);
  if (review.user_id === userId) return null;

  async function sendReport() {
    if (sending || !reason.trim()) return;
    setSending(true);
    try {
      await report(review.id, reason.trim());
      setReporting(false);
      setReason("");
      notify("Review reported. Thank you.");
    } catch {
      // The account write shows its error and preserves the text for retry.
    } finally {
      setSending(false);
    }
  }

  return reporting ? (
    <View style={[s.note, { gap: 8, marginTop: 8 }]}>
      <T style={{ fontWeight: "600" }}>Report this review</T>
      <Input
        accessibilityLabel="Reason for reporting"
        placeholder="What concerns you about this review?"
        value={reason}
        onChangeText={setReason}
        maxLength={500}
        multiline
      />
      <Button
        title="Send report"
        testID="review-report-send"
        loading={sending}
        disabled={sending || !reason.trim()}
        onPress={() => void sendReport()}
      />
      <Button
        title="Cancel"
        secondary
        disabled={sending}
        onPress={() => setReporting(false)}
      />
    </View>
  ) : (
    <View style={{ alignSelf: "flex-end" }}>
      <ChoiceMenu
        label="Review options"
        accessibilityLabel={`Options for ${review.display_name}’s review`}
        selected=""
        options={[
          { label: "Report review", value: "report" },
          { label: "Block author", value: "block" },
        ]}
        onSelect={(action) => {
          if (action === "report") {
            if (session) setReporting(true);
            else router.push("/auth");
          } else {
            void setAuthorBlocked(
              {
                blocked_user_id: review.user_id,
                display_name: review.display_name,
              },
              true,
            )
              .then(() =>
                notify(
                  "Author blocked. Manage blocked authors in Me → Privacy.",
                ),
              )
              .catch(() => {});
          }
        }}
      />
    </View>
  );
}

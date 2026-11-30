import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { useApp } from "../state/AppProvider";
import { sampleMenuTime } from "./campus-catalog";

/** Refresh status immediately on resume, including across campus midnight. */
export function useCampusNow() {
  const { sampleMenu } = useApp();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const update = () => setNow(new Date());
    const timer = setInterval(update, 30_000);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") update();
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, []);
  return sampleMenu ? sampleMenuTime : now;
}

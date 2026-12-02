import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { supabase, SUPABASE_URL } from "../lib/supabase";
import {
  indexDishDownloads,
  updateDishDownloads,
  type DishDownloads,
  type DishImageIndex,
  type DishObject,
} from "../lib/hosted-dish-art";

const cacheKey = "dish-images-v1:" + SUPABASE_URL;
export function useDishImages(load: () => Promise<DishObject[]>) {
  const [index, setIndex] = useState<DishImageIndex>({});
  const refreshRef = useRef<() => void>(() => {});
  useEffect(() => {
    let active = true;
    let running = false;
    let downloads: DishDownloads = {};
    let lastCache = "";
    const refresh = async () => {
      if (running || !active) return;
      running = true;
      try {
        const rows = await load();
        const next = await updateDishDownloads(
          rows,
          downloads,
          async (paths, seconds) => {
            const result = await supabase.storage
              .from("scu-menu-photos")
              .createSignedUrls(paths, seconds);
            if (result.error) throw result.error;
            return result.data;
          },
        );
        if (!active) return;
        const cache = JSON.stringify({ rows, downloads: next });
        if (cache === lastCache) return;
        downloads = next;
        lastCache = cache;
        setIndex(indexDishDownloads(rows, next));
        await AsyncStorage.setItem(cacheKey, cache);
      } catch {
        // Keep the previous image index and retry on the next foreground refresh.
      } finally {
        running = false;
      }
    };
    const start = async () => {
      try {
        const cache = await AsyncStorage.getItem(cacheKey);
        if (active && cache) {
          const saved = JSON.parse(cache);
          const index = indexDishDownloads(saved.rows, saved.downloads);
          downloads = saved.downloads;
          lastCache = cache;
          setIndex(index);
        }
      } catch {}
      if (!active) return;
      refreshRef.current = refresh;
      void refresh();
    };
    void start();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") refreshRef.current();
    });
    const timer = setInterval(() => {
      if (
        AppState.currentState !== "background" &&
        AppState.currentState !== "inactive"
      )
        refreshRef.current();
    }, 60_000);
    return () => {
      active = false;
      refreshRef.current = () => {};
      sub.remove();
      clearInterval(timer);
    };
  }, [load]);
  const refresh = useCallback(() => refreshRef.current(), []);
  return { index, refresh };
}

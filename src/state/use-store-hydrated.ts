import { useEffect, useState } from "react";
import { useAppStore } from "./app-store";

export function useStoreHydrated(): boolean {
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const markHydrated = () => setHydrated(true);
    const unsubscribe = useAppStore.persist.onFinishHydration(markHydrated);
    const timeout = useAppStore.persist.hasHydrated()
      ? setTimeout(markHydrated, 0)
      : undefined;

    return () => {
      if (timeout) clearTimeout(timeout);
      unsubscribe();
    };
  }, []);

  return hydrated;
}

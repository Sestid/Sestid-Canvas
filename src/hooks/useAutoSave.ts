import { useEffect } from "react";
import { reaction } from "mobx";
import { canvasStore } from "@/stores/canvasStore";
export const useAutoSave = () => {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const dispose = reaction(
      () => [canvasStore.revision, canvasStore.isReady],
      () => {
        if (!canvasStore.isReady) return;
        clearTimeout(timer);
        timer = setTimeout(() => {
          void canvasStore.saveToStorage().catch(() => {});
        }, 800);
      },
    );
    const save = () => {
      if (canvasStore.isReady && canvasStore.dirty)
        void canvasStore.saveToStorage().catch(() => {});
    };
    const warn = (event: BeforeUnloadEvent) => {
      if (canvasStore.dirty) {
        save();
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", warn);
    window.addEventListener("pagehide", save);
    const visibility = () => {
      if (document.visibilityState === "hidden") save();
    };
    document.addEventListener("visibilitychange", visibility);
    return () => {
      dispose();
      clearTimeout(timer);
      window.removeEventListener("beforeunload", warn);
      window.removeEventListener("pagehide", save);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);
};

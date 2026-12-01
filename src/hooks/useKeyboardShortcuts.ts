import { useEffect } from "react";
import { runInAction } from "mobx";
import toast from "react-hot-toast";
import { canvasStore } from "@/stores/canvasStore";
import { uiStore } from "@/stores/uiStore";
import { editableTarget } from "@/lib/files";
export const useKeyboardShortcuts = () => {
  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      const primary = event.metaKey || event.ctrlKey;
      if (key === "escape") {
        uiStore.closeOverlays();
        canvasStore.selectNode(null);
        return;
      }
      if (editableTarget(event.target)) {
        if (primary && key === "s") {
          event.preventDefault();
          void canvasStore
            .saveToStorage()
            .catch((error) => toast.error(error.message));
        }
        return;
      }
      if (
        uiStore.panel ||
        uiStore.commandPaletteOpen ||
        uiStore.fullscreenNodeId ||
        uiStore.imageEditorId ||
        document.querySelector('.ant-modal-wrap:not([style*="display: none"])')
      )
        return;
      const action = (callback: () => void) => {
        event.preventDefault();
        callback();
      };
      if (primary && key === "s")
        return action(() => {
          void canvasStore
            .saveToStorage()
            .then(() => toast.success("已保存到本地"))
            .catch((error) => toast.error(error.message));
        });
      if (primary && key === "k") return action(uiStore.openCommandPalette);
      if (primary && key === "z")
        return action(event.shiftKey ? canvasStore.redo : canvasStore.undo);
      if (primary && key === "y") return action(canvasStore.redo);
      if (primary && key === "a") return action(canvasStore.selectAll);
      if (primary && key === "d")
        return action(() => {
          uiStore.focus(canvasStore.duplicate());
        });
      if (primary && key === "g")
        return action(() => {
          if (event.shiftKey) canvasStore.ungroup();
          else canvasStore.groupSelected();
        });
      if (primary && key === "l")
        return action(() => {
          const nodes = canvasStore.selectedNodes;
          for (let index = 1; index < nodes.length; index++)
            canvasStore.onConnect({
              source: nodes[index - 1].id,
              target: nodes[index].id,
              sourceHandle: null,
              targetHandle: null,
            });
        });
      if (event.altKey && event.shiftKey && key === "f")
        return action(() => {
          canvasStore.arrange();
          uiStore.focus([]);
        });
      if (
        !primary &&
        !event.altKey &&
        (key === "delete" || key === "backspace")
      )
        return action(() => {
          canvasStore.deleteNodes();
          canvasStore.edges
            .filter((edge) => edge.selected)
            .forEach((edge) => canvasStore.removeEdge(edge.id));
        });
      if (!primary && !event.altKey && key.startsWith("arrow"))
        return action(() => {
          const amount = event.shiftKey ? 16 : 1;
          canvasStore.moveSelected(
            key === "arrowleft" ? -amount : key === "arrowright" ? amount : 0,
            key === "arrowup" ? -amount : key === "arrowdown" ? amount : 0,
          );
        });
      if (!primary && key === "v")
        runInAction(() => {
          uiStore.mode = "move";
        });
      if (!primary && key === "h")
        runInAction(() => {
          uiStore.mode = "hand";
        });
      if (event.code === "Space")
        action(() =>
          runInAction(() => {
            uiStore.spacePressed = true;
          }),
        );
      if (key === "?" || key === "/")
        action(() => uiStore.openPanel("shortcuts"));
    };
    const keyup = (event: KeyboardEvent) => {
      if (event.code === "Space")
        runInAction(() => {
          uiStore.spacePressed = false;
        });
    };
    const blur = () =>
      runInAction(() => {
        uiStore.spacePressed = false;
      });
    // 监听窗口级剪贴板事件，资产抽屉选中节点后也能复制粘贴。
    const clipboardLocked = (event: ClipboardEvent) =>
      event.defaultPrevented ||
      editableTarget(event.target) ||
      !!(
        uiStore.panel ||
        uiStore.commandPaletteOpen ||
        uiStore.fullscreenNodeId ||
        uiStore.imageEditorId
      ) ||
      !!document.querySelector('.ant-modal-wrap:not([style*="display: none"])');
    const copy = (event: ClipboardEvent) => {
      if (
        clipboardLocked(event) ||
        !canvasStore.selectedNodes.length ||
        !event.clipboardData
      )
        return;
      event.preventDefault();
      canvasStore.copySelection();
      event.clipboardData.setData(
        "application/x-sestid-canvas",
        JSON.stringify(canvasStore.exportCanvas(true)),
      );
      event.clipboardData.setData("text/plain", "[Sestid 画布节点]");
      if (event.type === "cut") canvasStore.deleteNodes();
      else toast.success("已复制节点及内部连线");
    };
    const paste = (event: ClipboardEvent) => {
      if (clipboardLocked(event) || !event.clipboardData) return;
      const files = Array.from(event.clipboardData.files);
      if (files.length) {
        event.preventDefault();
        void canvasStore
          .importFiles(files, uiStore.pointer)
          .then((count) => toast.success(`已导入 ${count} 个素材`))
          .catch((error) => toast.error(error.message));
        return;
      }
      const data = event.clipboardData.getData("application/x-sestid-canvas");
      if (data) {
        event.preventDefault();
        try {
          uiStore.focus(
            canvasStore.importCanvas(JSON.parse(data), false, uiStore.pointer),
          );
        } catch {
          toast.error("剪贴板画布数据无效");
        }
      } else if (canvasStore.hasClipboard) {
        event.preventDefault();
        uiStore.focus(canvasStore.paste(uiStore.pointer));
      }
    };
    window.addEventListener("copy", copy);
    window.addEventListener("cut", copy);
    window.addEventListener("paste", paste);
    window.addEventListener("keydown", keydown);
    window.addEventListener("keyup", keyup);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("copy", copy);
      window.removeEventListener("cut", copy);
      window.removeEventListener("paste", paste);
      window.removeEventListener("keydown", keydown);
      window.removeEventListener("keyup", keyup);
      window.removeEventListener("blur", blur);
    };
  }, []);
};

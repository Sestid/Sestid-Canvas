import type { CustomNodeData } from "@/types/nodes";
import { mediaUrl } from "./catalog";
export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function downloadJSON(value: unknown, name: string) {
  downloadBlob(
    new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }),
    name,
  );
}
export function downloadNode(data: CustomNodeData) {
  if (["storyboard", "video-merge", "tool", "3d-scene"].includes(data.type)) {
    downloadJSON(data, `${data.label}.json`);
    return;
  }
  const url = mediaUrl(data);
  if (url) {
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download =
      data.fileName ||
      `${data.label}.${data.type === "video" ? "mp4" : data.type === "audio" ? "wav" : "png"}`;
    anchor.click();
  } else
    downloadBlob(
      new Blob(
        [data.customText || data.output || data.script || data.prompt || ""],
        { type: "text/plain;charset=utf-8" },
      ),
      `${data.label}.txt`,
    );
}
export function readFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error(`无法读取 ${file.name}`));
    reader.readAsDataURL(file);
  });
}
export function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("图片无法读取，请重新导入本地图片"));
    image.src = url;
  });
}
export const editableTarget = (target: EventTarget | null) =>
  target instanceof Element &&
  !!target.closest('input, textarea, select, [contenteditable="true"]');

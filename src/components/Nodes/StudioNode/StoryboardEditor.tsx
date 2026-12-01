import type { Shot } from "@/types/nodes";
import {
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Download,
  Image,
  Video,
} from "lucide-react";
import { observer } from "mobx-react-lite";
import { canvasStore } from "@/stores/canvasStore";
import { newId } from "@/lib/catalog";
import { downloadBlob } from "@/lib/files";
import { uiStore } from "@/stores/uiStore";
export const StoryboardEditor = observer(
  ({
    nodeId,
    fullscreen = false,
  }: {
    nodeId: string;
    fullscreen?: boolean;
  }) => {
    const node = canvasStore.nodes.find((node) => node.id === nodeId);
    if (!node) return null;
    const shots = node.data.shots || [];
    const locked = !!node.data.locked;
    const update = (id: string, data: Partial<Shot>) =>
      canvasStore.updateNode(nodeId, {
        shots: shots.map((shot) =>
          shot.id === id ? { ...shot, ...data } : shot,
        ),
      });
    const reorder = (index: number, direction: number) => {
      const next = [...shots];
      [next[index], next[index + direction]] = [
        next[index + direction],
        next[index],
      ];
      canvasStore.updateNode(nodeId, { shots: next });
    };
    const exportCSV = () => {
      const quote = (value: string | number) =>
        `"${String(value).replace(/"/g, '""')}"`;
      const rows = [
        ["镜头", "画面描述", "对白", "时长（秒）", "景别"],
        ...shots.map((shot) => [
          shot.title,
          shot.description,
          shot.dialogue,
          shot.duration,
          shot.camera,
        ]),
      ];
      downloadBlob(
        new Blob(
          ["\uFEFF" + rows.map((row) => row.map(quote).join(",")).join("\r\n")],
          { type: "text/csv;charset=utf-8" },
        ),
        `${node.data.label}.csv`,
      );
    };
    const derive = (type: "image" | "video") => {
      const ids = shots.map((shot, index) =>
        canvasStore.addDerived(
          nodeId,
          type,
          {
            label: shot.title,
            prompt: [shot.description, shot.camera, shot.dialogue]
              .filter(Boolean)
              .join("；"),
            duration: shot.duration,
          },
          index * 420,
        ),
      );
      uiStore.focus(ids);
    };
    return (
      <div
        className={`storyboard-editor nodrag nowheel ${fullscreen ? "full" : ""}`}
      >
        <div className="storyboard-summary">
          <span>
            {shots.length} 个镜头 <i />
            总时长{" "}
            {shots.reduce((sum, shot) => sum + shot.duration, 0).toFixed(1)} s
          </span>
          <button className="text-button" onClick={exportCSV}>
            <Download size={13} />
            CSV
          </button>
        </div>
        <div className="shot-table">
          <div className="shot-table-head">
            <span>镜头 / 景别</span>
            <span>画面与对白</span>
            <span>时长</span>
          </div>
          {shots.map((shot, index) => (
            <div className="shot-row" key={shot.id}>
              <div>
                <input
                  aria-label={`镜头 ${index + 1} 名称`}
                  value={shot.title}
                  disabled={locked}
                  onChange={(event) =>
                    update(shot.id, { title: event.target.value })
                  }
                />
                <select
                  aria-label={`镜头 ${index + 1} 景别`}
                  disabled={locked}
                  value={shot.camera}
                  onChange={(event) =>
                    update(shot.id, { camera: event.target.value })
                  }
                >
                  {["远景", "全景", "中景", "近景", "特写", "俯拍", "仰拍"].map(
                    (camera) => (
                      <option key={camera}>{camera}</option>
                    ),
                  )}
                </select>
              </div>
              <div>
                <textarea
                  aria-label={`镜头 ${index + 1} 画面`}
                  placeholder="描述镜头画面…"
                  value={shot.description}
                  disabled={locked}
                  onChange={(event) =>
                    update(shot.id, { description: event.target.value })
                  }
                  rows={2}
                />
                <input
                  aria-label={`镜头 ${index + 1} 对白`}
                  placeholder="对白 / 旁白"
                  value={shot.dialogue}
                  disabled={locked}
                  onChange={(event) =>
                    update(shot.id, { dialogue: event.target.value })
                  }
                />
              </div>
              <div>
                <label>
                  <input
                    aria-label={`镜头 ${index + 1} 时长`}
                    type="number"
                    min="0.1"
                    max="3600"
                    step="0.5"
                    disabled={locked}
                    value={shot.duration}
                    onChange={(event) =>
                      update(shot.id, {
                        duration: Math.max(
                          0.1,
                          Number(event.target.value) || 0.1,
                        ),
                      })
                    }
                  />
                  s
                </label>
                <div className="shot-actions">
                  <button
                    title="上移镜头"
                    aria-label="上移镜头"
                    disabled={index === 0 || locked}
                    onClick={() => reorder(index, -1)}
                  >
                    <ArrowUp size={12} />
                  </button>
                  <button
                    title="下移镜头"
                    aria-label="下移镜头"
                    disabled={index === shots.length - 1 || locked}
                    onClick={() => reorder(index, 1)}
                  >
                    <ArrowDown size={12} />
                  </button>
                  <button
                    title="删除镜头"
                    aria-label="删除镜头"
                    disabled={locked}
                    onClick={() =>
                      canvasStore.updateNode(nodeId, {
                        shots: shots.filter((item) => item.id !== shot.id),
                      })
                    }
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
        <button
          className="add-shot"
          disabled={locked}
          onClick={() =>
            canvasStore.updateNode(nodeId, {
              shots: [
                ...shots,
                {
                  id: newId(),
                  title: `镜头 ${String(shots.length + 1).padStart(2, "0")}`,
                  description: "",
                  dialogue: "",
                  duration: 5,
                  camera: "中景",
                },
              ],
            })
          }
        >
          <Plus size={14} />
          添加镜头
        </button>
        <div className="storyboard-derive">
          <button
            className="button"
            disabled={!shots.length || locked}
            onClick={() => derive("image")}
          >
            <Image size={14} />
            创建分镜图片节点
          </button>
          <button
            className="button"
            disabled={!shots.length || locked}
            onClick={() => derive("video")}
          >
            <Video size={14} />
            创建分镜视频节点
          </button>
        </div>
      </div>
    );
  },
);

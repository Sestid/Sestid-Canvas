import { observer } from "mobx-react-lite";
import { runInAction } from "mobx";
import { X, Download, Scissors, FileText } from "lucide-react";
import { uiStore } from "@/stores/uiStore";
import { canvasStore } from "@/stores/canvasStore";
import { getNodeMeta, isImage } from "@/lib/catalog";
import { downloadNode } from "@/lib/files";
import { StoryboardEditor } from "@/components/Nodes/StudioNode/StoryboardEditor";
import { SequenceEditor } from "@/components/Nodes/StudioNode/SequenceEditor";
import { splitParagraphs } from "@/components/Nodes/StudioNode/StudioNode";
export const FullscreenEditor = observer(() => {
  const node = canvasStore.nodes.find(
    (node) => node.id === uiStore.fullscreenNodeId,
  );
  if (!node) return null;
  const data = node.data;
  const Icon = getNodeMeta(data.type).icon;
  return (
    <div
      className="fullscreen-panel"
      role="dialog"
      aria-modal="true"
      aria-label="全屏编辑器"
    >
      <div className="fullscreen-header">
        <Icon size={18} />
        <input
          aria-label="全屏节点名称"
          disabled={data.locked}
          value={data.label}
          onChange={(event) =>
            canvasStore.updateNode(node.id, { label: event.target.value })
          }
        />
        <span className="muted">{getNodeMeta(data.type).label}</span>
        <div className="spacer" />
        {["text", "script"].includes(data.type) && (
          <button
            className="button"
            disabled={data.locked}
            onClick={() => splitParagraphs(node.id)}
          >
            <Scissors size={14} />
            拆分段落
          </button>
        )}
        <button className="button" onClick={() => downloadNode(data)}>
          <Download size={14} />
          下载
        </button>
        <button
          className="icon-button"
          aria-label="关闭全屏编辑器"
          title="关闭 Esc"
          onClick={() =>
            runInAction(() => {
              uiStore.fullscreenNodeId = null;
            })
          }
        >
          <X size={20} />
        </button>
      </div>
      <div className="fullscreen-content">
        {["text", "script"].includes(data.type) ? (
          <div className="fullscreen-writing">
            <span>
              <FileText size={15} />
              {data.type === "script" ? "剧本" : "自由写作"}
              <small>
                {(data.customText || data.output || "").length} 字 · 自动保存
              </small>
            </span>
            <textarea
              autoFocus
              aria-label="全屏文本内容"
              placeholder="从这里开始…"
              disabled={data.locked}
              value={data.customText ?? data.output ?? ""}
              onChange={(event) =>
                canvasStore.updateNode(node.id, {
                  customText: event.target.value,
                })
              }
            />
          </div>
        ) : data.type === "storyboard" ? (
          <StoryboardEditor nodeId={node.id} fullscreen />
        ) : data.type === "video-merge" ? (
          <SequenceEditor nodeId={node.id} />
        ) : isImage(data.type) && data.imageUrl ? (
          <img src={data.imageUrl} alt={data.label} />
        ) : data.type === "video" && data.videoUrl ? (
          <video src={data.videoUrl} controls autoPlay />
        ) : data.type === "audio" && data.audioUrl ? (
          <div className="fullscreen-audio">
            <Icon size={48} />
            <audio src={data.audioUrl} controls autoPlay />
            <p>{data.script}</p>
          </div>
        ) : (
          <div className="modal-empty">
            <Icon size={48} />
            <p>还没有可预览的素材</p>
            <span>关闭预览后，在节点中导入本地素材。</span>
          </div>
        )}
      </div>
      <div className="fullscreen-bottom">
        {data.label}
        <span>Esc 返回画布</span>
      </div>
    </div>
  );
});

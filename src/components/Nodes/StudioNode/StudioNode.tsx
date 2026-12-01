import { useRef, useState } from "react";
import { observer } from "mobx-react-lite";
import { runInAction } from "mobx";
import {
  Handle,
  Position,
  NodeResizer,
  NodeToolbar,
  type NodeProps,
} from "@xyflow/react";
import {
  Copy,
  Maximize2,
  Download,
  Trash2,
  MoreHorizontal,
  Upload,
  LockKeyhole,
  Unlock,
  ChevronDown,
  ChevronUp,
  Scissors,
  Camera,
  SlidersHorizontal,
  Plus,
  X,
  Wand2,
  Grid2X2,
  FileText,
  ArrowRight,
  GripVertical,
} from "lucide-react";
import toast from "react-hot-toast";
import { canvasStore } from "@/stores/canvasStore";
import { uiStore } from "@/stores/uiStore";
import {
  getNodeMeta,
  isGroup,
  isImage,
  mediaUrl,
  TOOL_PRESETS,
  newId,
} from "@/lib/catalog";
import { downloadNode, downloadJSON } from "@/lib/files";
import { captureFrame, splitImage, trimAudio } from "@/lib/media";
import type { CustomNode, CustomNodeData, NodeType } from "@/types/nodes";
import { StoryboardEditor } from "./StoryboardEditor";
import { SequenceEditor } from "./SequenceEditor";

const ToolbarButton = ({
  label,
  onClick,
  children,
  disabled = false,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
  disabled?: boolean;
}) => (
  <button
    title={label}
    aria-label={label}
    disabled={disabled}
    onClick={onClick}
  >
    {children}
  </button>
);
export const splitParagraphs = (id: string) => {
  const node = canvasStore.nodes.find((node) => node.id === id);
  if (!node) return;
  const text =
    node.data.customText || node.data.output || node.data.prompt || "";
  const paragraphs = text
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (!paragraphs.length) return toast.error("请先输入需要拆分的文本");
  uiStore.focus(
    paragraphs.map((part, index) =>
      canvasStore.addDerived(
        id,
        "text",
        { label: `${node.data.label} · ${index + 1}`, customText: part },
        index * 350,
      ),
    ),
  );
};
const StudioNode = observer(({ id, data, selected }: NodeProps<CustomNode>) => {
  const node = canvasStore.nodes.find((node) => node.id === id)!;
  const meta = getNodeMeta(data.type);
  const Icon = meta.icon;
  const group = isGroup(data.type);
  const singleSelected = selected && canvasStore.selectedNodes.length === 1;
  const [renaming, setRenaming] = useState(false);
  const [referencesOpen, setReferencesOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const update = (updates: Partial<CustomNodeData>) =>
    canvasStore.updateNode(id, updates);
  const upload = async (files: File[]) => {
    try {
      await canvasStore.importFiles(
        files,
        canvasStore.absolutePosition(node),
        id,
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "导入失败");
    }
  };
  const deriveGrid = async (count: number) => {
    if (!data.imageUrl) return;
    setBusy(true);
    try {
      const results = await splitImage(data.imageUrl, count, count);
      uiStore.focus(
        results.map((url, index) =>
          canvasStore.addDerived(
            id,
            "image",
            {
              imageUrl: url,
              label: `${data.label} · ${index + 1}`,
              status: "completed",
              fileName: `${data.label}-${index + 1}.png`,
            },
            index * 380,
          ),
        ),
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "拆图失败");
    } finally {
      setBusy(false);
    }
  };
  const screenshot = () => {
    try {
      if (!video.current) return;
      const url = captureFrame(video.current);
      const outputId = canvasStore.addDerived(id, "image", {
        imageUrl: url,
        label: `${data.label} · ${video.current.currentTime.toFixed(2)}s`,
        status: "completed",
      });
      uiStore.focus([outputId]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "截帧失败");
    }
  };
  const cutAudio = async () => {
    if (!data.audioUrl) return;
    setBusy(true);
    try {
      const url = await trimAudio(
        data.audioUrl,
        data.trimStart || 0,
        data.trimEnd,
      );
      uiStore.focus([
        canvasStore.addDerived(id, "audio", {
          audioUrl: url,
          label: `${data.label} · 裁剪`,
          fileName: `${data.label}-裁剪.wav`,
          status: "completed",
        }),
      ]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "音频裁剪失败");
    } finally {
      setBusy(false);
    }
  };
  const references = canvasStore.incoming(id);
  return (
    <div
      className={`studio-node ${group ? "group-node" : ""} ${selected ? "selected" : ""} ${data.locked ? "locked" : ""}`}
      style={
        { "--node-color": data.color || meta.color } as React.CSSProperties
      }
    >
      <NodeResizer
        isVisible={singleSelected && !data.locked && !data.collapsed}
        minWidth={group ? 380 : data.type === "storyboard" ? 600 : 300}
        minHeight={group ? 200 : 160}
        color={data.color || meta.color}
        onResizeStart={() => canvasStore.checkpoint()}
      />
      <NodeToolbar
        isVisible={singleSelected}
        position={Position.Top}
        offset={14}
        className="node-toolbar nodrag nopan"
      >
        <ToolbarButton
          label="复制节点"
          onClick={() => canvasStore.duplicate([id])}
        >
          <Copy size={15} />
        </ToolbarButton>
        {!group && (
          <ToolbarButton
            label="全屏编辑 / 预览"
            onClick={() =>
              runInAction(() => {
                uiStore.fullscreenNodeId = id;
              })
            }
          >
            <Maximize2 size={15} />
          </ToolbarButton>
        )}
        {data.imageUrl && (
          <>
            <ToolbarButton
              label="编辑图片"
              disabled={!!data.locked}
              onClick={() =>
                runInAction(() => {
                  uiStore.imageEditorId = id;
                })
              }
            >
              <SlidersHorizontal size={15} />
            </ToolbarButton>
            <ToolbarButton
              label="四宫格拆图"
              disabled={busy || !!data.locked}
              onClick={() => void deriveGrid(2)}
            >
              <Grid2X2 size={15} />
            </ToolbarButton>
            <ToolbarButton
              label="九宫格拆图"
              disabled={busy || !!data.locked}
              onClick={() => void deriveGrid(3)}
            >
              <span className="tiny">3×3</span>
            </ToolbarButton>
          </>
        )}
        {data.type === "video" && data.videoUrl && (
          <ToolbarButton label="截取当前帧" onClick={screenshot}>
            <Camera size={15} />
          </ToolbarButton>
        )}
        {data.type === "audio" && data.audioUrl && (
          <ToolbarButton
            label="裁剪并创建音频"
            disabled={busy || !!data.locked}
            onClick={() => void cutAudio()}
          >
            <Scissors size={15} />
          </ToolbarButton>
        )}
        {["text", "script"].includes(data.type) && (
          <ToolbarButton
            label="按空行拆分段落"
            disabled={!!data.locked}
            onClick={() => splitParagraphs(id)}
          >
            <Scissors size={15} />
          </ToolbarButton>
        )}
        <ToolbarButton
          label={group ? "导出分组" : "下载内容"}
          onClick={() =>
            group
              ? downloadJSON(
                  canvasStore.exportCanvas(true),
                  `${data.label}.json`,
                )
              : downloadNode(data)
          }
        >
          <Download size={15} />
        </ToolbarButton>
        <ToolbarButton
          label={data.locked ? "解锁节点" : "锁定节点"}
          onClick={() => update({ locked: !data.locked })}
        >
          {data.locked ? <Unlock size={15} /> : <LockKeyhole size={15} />}
        </ToolbarButton>
        <ToolbarButton
          label="删除节点"
          disabled={!!data.locked}
          onClick={() => canvasStore.deleteNode(id)}
        >
          <Trash2 size={15} />
        </ToolbarButton>
      </NodeToolbar>
      {!group && (
        <Handle type="target" position={Position.Left} title="拖入引用连线" />
      )}
      <div className="node-header node-drag-handle">
        <Icon size={16} />
        <div className="node-title">
          {renaming ? (
            <input
              autoFocus
              className="nodrag"
              aria-label="节点名称"
              value={data.label}
              onChange={(event) => update({ label: event.target.value })}
              onBlur={() => setRenaming(false)}
              onKeyDown={(event) => {
                if (event.key === "Enter") setRenaming(false);
              }}
            />
          ) : (
            <span
              onDoubleClick={() => !data.locked && setRenaming(true)}
              title="双击重命名"
            >
              {data.label || meta.label}
            </span>
          )}
        </div>
        {data.locked && <LockKeyhole size={12} />}
        {group && (
          <small>
            {canvasStore.nodes.filter((child) => child.parentId === id).length}{" "}
            个节点
          </small>
        )}
        {!group && (
          <button
            className="nodrag node-header-button"
            title={data.collapsed ? "展开节点" : "折叠节点"}
            aria-label={data.collapsed ? "展开节点" : "折叠节点"}
            disabled={data.locked}
            onClick={() => update({ collapsed: !data.collapsed })}
          >
            {data.collapsed ? (
              <ChevronDown size={14} />
            ) : (
              <ChevronUp size={14} />
            )}
          </button>
        )}
        <button
          className="nodrag node-header-button"
          title="节点菜单"
          aria-label="节点菜单"
          onClick={(event) => {
            if (!node.selected) canvasStore.selectNode(id);
            uiStore.showContextMenu(event.clientX, event.clientY, id);
          }}
        >
          <MoreHorizontal size={16} />
        </button>
      </div>
      {!group && !data.collapsed && (
        <div className="node-content nowheel">
          {(data.type === "text" || data.type === "script") && (
            <>
              <div className="text-node-caption">
                <span>{data.type === "script" ? "剧本编辑" : "自由文本"}</span>
                <span>{(data.customText || data.output || "").length} 字</span>
              </div>
              <textarea
                className="node-writing nodrag nowheel"
                aria-label={`${data.label}内容`}
                disabled={data.locked}
                placeholder={
                  data.type === "script"
                    ? "场景、人物、行动、对白……\n在这里开始你的故事。"
                    : "写下灵感，让想法开始生长……"
                }
                value={data.customText ?? data.output ?? ""}
                onChange={(event) => update({ customText: event.target.value })}
                rows={data.type === "script" ? 9 : 6}
              />
              {data.type === "script" && singleSelected && (
                <button
                  className="button nodrag"
                  disabled={data.locked}
                  onClick={() => {
                    const content = data.customText || data.output || "";
                    const shots = content
                      .split(/\n\s*\n/)
                      .filter((part) => part.trim())
                      .map((part, index) => ({
                        id: newId(),
                        title: `镜头 ${index + 1}`,
                        description: part.trim(),
                        dialogue: "",
                        duration: 5,
                        camera: "中景",
                      }));
                    if (!shots.length) return toast.error("请先输入剧本内容");
                    uiStore.focus([
                      canvasStore.addDerived(id, "storyboard", {
                        label: `${data.label} · 分镜`,
                        shots,
                      }),
                    ]);
                  }}
                >
                  <FileText size={13} />
                  按段落建立分镜表
                  <ArrowRight size={13} />
                </button>
              )}
            </>
          )}
          {isImage(data.type) && (
            <div
              className="media-preview nodrag"
              onDragOver={(event) => {
                event.preventDefault();
                event.stopPropagation();
              }}
              onDrop={(event) => {
                event.preventDefault();
                event.stopPropagation();
                if (!data.locked)
                  void upload(Array.from(event.dataTransfer.files));
              }}
            >
              {data.imageUrl ? (
                <>
                  <img
                    src={data.imageUrl}
                    alt={data.label}
                    onDoubleClick={() =>
                      runInAction(() => {
                        uiStore.fullscreenNodeId = id;
                      })
                    }
                  />
                  <div className="media-hover">
                    <button
                      disabled={data.locked}
                      onClick={() => input.current?.click()}
                    >
                      替换图片
                    </button>
                    <button
                      onClick={() =>
                        runInAction(() => {
                          uiStore.fullscreenNodeId = id;
                        })
                      }
                    >
                      <Maximize2 size={14} />
                    </button>
                  </div>
                </>
              ) : (
                <button
                  className="upload-placeholder"
                  disabled={data.locked}
                  onClick={() => input.current?.click()}
                >
                  <span className="placeholder-art">
                    <Icon size={31} strokeWidth={1} />
                    <span />
                    <span />
                  </span>
                  <strong>
                    {data.type === "image"
                      ? "一张画面，无限可能"
                      : `为${meta.label}添加参考图`}
                  </strong>
                  <span>点击上传，或拖拽图片至此</span>
                  <small>PNG · JPG · WebP · GIF</small>
                </button>
              )}
            </div>
          )}
          {data.type === "video" && (
            <div className="nodrag nowheel">
              {data.videoUrl ? (
                <video
                  ref={video}
                  src={data.videoUrl}
                  controls
                  preload="metadata"
                  className="node-video"
                  onPlay={() => {
                    if (
                      video.current &&
                      video.current.currentTime < (data.trimStart || 0)
                    )
                      video.current.currentTime = data.trimStart || 0;
                  }}
                  onTimeUpdate={() => {
                    if (
                      video.current &&
                      data.trimEnd &&
                      video.current.currentTime >= data.trimEnd
                    ) {
                      video.current.pause();
                      video.current.currentTime = data.trimStart || 0;
                    }
                  }}
                />
              ) : (
                <button
                  className="upload-placeholder video-placeholder"
                  disabled={data.locked}
                  onClick={() => input.current?.click()}
                >
                  <span className="placeholder-art">
                    <Icon size={34} strokeWidth={1} />
                  </span>
                  <strong>把故事变成流动的画面</strong>
                  <span>上传视频以预览、截帧和设置片段</span>
                </button>
              )}
            </div>
          )}
          {data.type === "audio" && (
            <div className="audio-content nodrag nowheel">
              <div className="audio-wave">
                {Array.from({ length: 46 }, (_, index) => (
                  <i
                    key={index}
                    style={{
                      height: `${8 + Math.abs(Math.sin(index * 1.7) * Math.cos(index * 0.4)) * 46}px`,
                    }}
                  />
                ))}
              </div>
              {data.audioUrl ? (
                <audio
                  ref={audio}
                  src={data.audioUrl}
                  controls
                  onPlay={() => {
                    if (audio.current) {
                      audio.current.playbackRate = data.playbackRate || 1;
                      audio.current.volume = (data.volume ?? 100) / 100;
                    }
                  }}
                />
              ) : (
                <button
                  className="button"
                  disabled={data.locked}
                  onClick={() => input.current?.click()}
                >
                  <Upload size={14} />
                  导入音频
                </button>
              )}
              <textarea
                aria-label="配音台词"
                placeholder="输入配音台词或旁白…"
                disabled={data.locked}
                value={data.script || ""}
                onChange={(event) => update({ script: event.target.value })}
                rows={3}
              />
            </div>
          )}
          {data.type === "storyboard" && <StoryboardEditor nodeId={id} />}
          {data.type === "video-merge" && <SequenceEditor nodeId={id} />}
          {data.type === "3d-scene" && (
            <div className="space-preview">
              <div className="space-horizon" />
              <div
                className="space-floor"
                style={{
                  transform: `rotateX(${65 + (data.verticalAngle || 0) / 6}deg) rotateZ(${(data.horizontalRotation || 0) / 4}deg)`,
                }}
              />
              <div
                className="space-object"
                style={{
                  transform: `translate(-50%,-50%) perspective(500px) rotateX(${(data.verticalAngle || 0) - 15}deg) rotateY(${(data.horizontalRotation || 0) + 30}deg) scale(${(data.focalLength || 50) / 50})`,
                }}
              >
                {["front", "back", "left", "right", "top", "bottom"].map(
                  (face) => (
                    <div className={`cube-face ${face}`} key={face} />
                  ),
                )}
              </div>
              <span>构图预演 · {data.focalLength || 50} mm</span>
            </div>
          )}
          {data.type === "tool" && (
            <div className="tool-content nodrag">
              <Wand2 size={27} />
              <h4>
                {TOOL_PRESETS.find((tool) => tool.id === data.toolType)
                  ?.label || "创作工具箱"}
              </h4>
              <p>选择一个预设，创建带提示词和来源连线的创作流程。</p>
              <select
                aria-label="工具预设"
                value={data.toolType || "character-turnaround"}
                disabled={data.locked}
                onChange={(event) => update({ toolType: event.target.value })}
              >
                {TOOL_PRESETS.map((tool) => (
                  <option key={tool.id} value={tool.id}>
                    {tool.label}
                  </option>
                ))}
              </select>
              <button
                className="button"
                disabled={data.locked}
                onClick={() => {
                  const preset =
                    TOOL_PRESETS.find((tool) => tool.id === data.toolType) ||
                    TOOL_PRESETS[0];
                  uiStore.focus(
                    Array.from({ length: preset.count }, (_, index) =>
                      canvasStore.addDerived(
                        id,
                        preset.target as NodeType,
                        {
                          label: `${preset.label} ${index + 1}`,
                          prompt: `${data.prompt || ""}\n${preset.description}；${preset.id === "character-turnaround" ? ["正面视图", "侧面视图", "背面视图"][index] : `画面 ${index + 1}`}`,
                        },
                        index * 420,
                      ),
                    ),
                  );
                }}
              >
                <Plus size={14} />
                创建流程节点
              </button>
            </div>
          )}
          {data.versions && data.versions.length > 1 && (
            <div className="media-versions nodrag nowheel">
              <span>素材历史</span>
              {data.versions.map((version, index) => (
                <button
                  className={mediaUrl(data) === version.url ? "active" : ""}
                  title={version.name}
                  disabled={data.locked}
                  key={version.id}
                  onClick={() =>
                    update({
                      [data.type === "video"
                        ? "videoUrl"
                        : data.type === "audio"
                          ? "audioUrl"
                          : "imageUrl"]: version.url,
                      fileName: version.name,
                    })
                  }
                >
                  {isImage(data.type) ? (
                    <img src={version.url} alt={version.name} />
                  ) : (
                    index + 1
                  )}
                </button>
              ))}
            </div>
          )}
          {singleSelected && !data.locked && (
            <div className="node-settings nodrag nowheel">
              <div className="reference-heading">
                <span>
                  <GripVertical size={12} />
                  引用素材 <small>{references.length}</small>
                </span>
                <button
                  className="text-button"
                  onClick={() => setReferencesOpen(!referencesOpen)}
                >
                  <Plus size={13} />
                  引用
                </button>
              </div>
              {references.length > 0 && (
                <div className="reference-chips">
                  {references.map((source) => (
                    <span
                      key={source.id}
                      title={source.data.customText || source.data.prompt}
                    >
                      <span style={{ color: getNodeMeta(source.type).color }}>
                        @
                      </span>
                      <button onClick={() => uiStore.focus([source.id])}>
                        {source.data.label}
                      </button>
                      <button
                        aria-label={`移除引用 ${source.data.label}`}
                        onClick={() => {
                          const edge = canvasStore.edges.find(
                            (edge) =>
                              edge.source === source.id && edge.target === id,
                          );
                          if (edge) canvasStore.removeEdge(edge.id);
                        }}
                      >
                        <X size={11} />
                      </button>
                    </span>
                  ))}
                </div>
              )}
              {referencesOpen && (
                <select
                  aria-label="添加引用素材"
                  value=""
                  onChange={(event) => {
                    if (event.target.value)
                      canvasStore.onConnect({
                        source: event.target.value,
                        target: id,
                        sourceHandle: null,
                        targetHandle: null,
                      });
                    setReferencesOpen(false);
                  }}
                >
                  <option value="">选择一个节点作为引用…</option>
                  {canvasStore.nodes
                    .filter((source) =>
                      canvasStore.canConnect({ source: source.id, target: id }),
                    )
                    .map((source) => (
                      <option key={source.id} value={source.id}>
                        {getNodeMeta(source.type).label} · {source.data.label}
                      </option>
                    ))}
                </select>
              )}
              {!["text", "script", "storyboard", "video-merge"].includes(
                data.type,
              ) && (
                <>
                  <label className="field-label">
                    {data.type === "scene" ||
                    data.type === "role" ||
                    data.type === "prop"
                      ? "设定 / 提示词"
                      : "创作提示词"}
                  </label>
                  <textarea
                    aria-label="创作提示词"
                    placeholder="描述你的想法，可通过引用关联其他节点…"
                    value={data.prompt || ""}
                    onChange={(event) => update({ prompt: event.target.value })}
                    rows={3}
                  />
                  <div className="settings-grid">
                    <label>
                      画面比例
                      <select
                        value={data.aspectRatio || "16:9"}
                        onChange={(event) =>
                          update({ aspectRatio: event.target.value })
                        }
                      >
                        {["16:9", "9:16", "1:1", "4:3", "3:4", "21:9"].map(
                          (ratio) => (
                            <option key={ratio}>{ratio}</option>
                          ),
                        )}
                      </select>
                    </label>
                    <label>
                      分辨率
                      <select
                        value={data.resolution || "1080p"}
                        onChange={(event) =>
                          update({ resolution: event.target.value })
                        }
                      >
                        {["720p", "1080p", "2K", "4K"].map((resolution) => (
                          <option key={resolution}>{resolution}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                  {(isImage(data.type) || data.type === "3d-scene") && (
                    <details className="camera-settings">
                      <summary>机位与画面设置</summary>
                      <label>
                        画面风格
                        <select
                          aria-label="画面风格"
                          value={data.style || "写实"}
                          onChange={(event) =>
                            update({ style: event.target.value })
                          }
                        >
                          {["写实", "电影", "动漫", "水彩", "油画", "3D"].map(
                            (style) => (
                              <option key={style}>{style}</option>
                            ),
                          )}
                        </select>
                      </label>
                      {(
                        [
                          {
                            key: "horizontalRotation",
                            label: "水平角度",
                            min: -180,
                            max: 180,
                            value: data.horizontalRotation || 0,
                          },
                          {
                            key: "verticalAngle",
                            label: "垂直角度",
                            min: -90,
                            max: 90,
                            value: data.verticalAngle || 0,
                          },
                          {
                            key: "focalLength",
                            label: "焦距",
                            min: 14,
                            max: 200,
                            value: data.focalLength || 50,
                          },
                        ] as const
                      ).map((field) => (
                        <label key={field.key}>
                          {field.label}
                          <span>
                            {field.value}
                            {field.key === "focalLength" ? "mm" : "°"}
                          </span>
                          <input
                            aria-label={field.label}
                            type="range"
                            min={field.min}
                            max={field.max}
                            value={field.value}
                            onChange={(event) =>
                              update({
                                [field.key]: Number(event.target.value),
                              })
                            }
                          />
                        </label>
                      ))}
                    </details>
                  )}
                  {data.type === "video" && (
                    <div className="settings-grid">
                      <label>
                        创作模式
                        <select
                          value={data.mode || "text-to-video"}
                          onChange={(event) =>
                            update({
                              mode: event.target
                                .value as CustomNodeData["mode"],
                            })
                          }
                        >
                          <option value="text-to-video">文生视频</option>
                          <option value="frame-to-video">图生视频</option>
                        </select>
                      </label>
                      <label>
                        运镜
                        <select
                          value={data.cameraMovement || "固定"}
                          onChange={(event) =>
                            update({ cameraMovement: event.target.value })
                          }
                        >
                          {[
                            "固定",
                            "推进",
                            "拉远",
                            "水平摇移",
                            "垂直摇移",
                            "环绕",
                            "跟随",
                          ].map((mode) => (
                            <option key={mode}>{mode}</option>
                          ))}
                        </select>
                      </label>
                      <label>
                        目标时长（s）
                        <input
                          type="number"
                          min="1"
                          max="120"
                          value={data.duration || 5}
                          onChange={(event) =>
                            update({
                              duration: Math.max(1, Number(event.target.value)),
                            })
                          }
                        />
                      </label>
                      <label>
                        声音
                        <select
                          value={String(!!data.enableAudio)}
                          onChange={(event) =>
                            update({
                              enableAudio: event.target.value === "true",
                            })
                          }
                        >
                          <option value="false">无声</option>
                          <option value="true">保留声音意图</option>
                        </select>
                      </label>
                    </div>
                  )}
                  {data.type === "audio" && (
                    <div className="settings-grid">
                      <label>
                        音色备注
                        <input
                          value={data.voice || ""}
                          onChange={(event) =>
                            update({ voice: event.target.value })
                          }
                          placeholder="温柔女声"
                        />
                      </label>
                      <label>
                        播放速度
                        <select
                          value={data.playbackRate || 1}
                          onChange={(event) => {
                            const rate = Number(event.target.value);
                            update({ playbackRate: rate });
                            if (audio.current)
                              audio.current.playbackRate = rate;
                          }}
                        >
                          {[0.5, 0.75, 1, 1.25, 1.5, 2].map((rate) => (
                            <option key={rate} value={rate}>
                              {rate}×
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        播放音量
                        <input
                          type="range"
                          min="0"
                          max="100"
                          value={data.volume ?? 100}
                          onChange={(event) => {
                            const volume = Number(event.target.value);
                            update({ volume });
                            if (audio.current)
                              audio.current.volume = volume / 100;
                          }}
                        />
                      </label>
                    </div>
                  )}
                  {(data.videoUrl || data.audioUrl) && (
                    <div className="settings-grid">
                      <label>
                        片段起点（s）
                        <input
                          aria-label="片段起点"
                          type="number"
                          min="0"
                          step="0.1"
                          value={data.trimStart || 0}
                          onChange={(event) =>
                            update({
                              trimStart: Math.max(
                                0,
                                Number(event.target.value),
                              ),
                            })
                          }
                        />
                      </label>
                      <label>
                        片段终点（s）
                        <input
                          aria-label="片段终点"
                          type="number"
                          min="0"
                          step="0.1"
                          value={data.trimEnd ?? ""}
                          placeholder="完整时长"
                          onChange={(event) =>
                            update({
                              trimEnd: event.target.value
                                ? Math.max(0, Number(event.target.value))
                                : undefined,
                            })
                          }
                        />
                      </label>
                    </div>
                  )}
                  {data.type !== "tool" && data.type !== "3d-scene" && (
                    <div className="generation-config">
                      <input
                        aria-label="模型备注"
                        placeholder="模型备注（可选）"
                        value={data.model || ""}
                        onChange={(event) =>
                          update({ model: event.target.value })
                        }
                      />
                      <span title="仅保留本地参数与流程，未连接模型生成服务">
                        生成服务未接入
                      </span>
                    </div>
                  )}
                </>
              )}
              <label className="field-label">备注</label>
              <input
                aria-label="节点备注"
                placeholder="补充创作说明…"
                value={data.notes || ""}
                onChange={(event) => update({ notes: event.target.value })}
              />
            </div>
          )}
          <div className="node-footer">
            <span>
              <i />
              {data.locked
                ? "已锁定"
                : mediaUrl(data)
                  ? "本地素材"
                  : meta.label}
            </span>
            <span>{singleSelected ? "拖动边框调整大小" : "点击编辑"}</span>
          </div>
        </div>
      )}
      <input
        ref={input}
        type="file"
        hidden
        accept={
          data.type === "video"
            ? "video/*"
            : data.type === "audio"
              ? "audio/*"
              : "image/*"
        }
        onChange={(event) => {
          void upload(Array.from(event.target.files || []));
          event.target.value = "";
        }}
      />
      {!group && (
        <Handle
          type="source"
          position={Position.Right}
          title="拖出连线，作为下游引用"
        />
      )}
    </div>
  );
});
export default StudioNode;

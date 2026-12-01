import { useRef, useState } from "react";
import { observer } from "mobx-react-lite";
import { runInAction } from "mobx";
import { App } from "antd";
import {
  X,
  Plus,
  Search,
  Upload,
  Download,
  History,
  Trash2,
  RotateCcw,
  FolderPlus,
  ArrowUpRight,
  Image,
  Video,
  Mic,
  FileText,
  Check,
} from "lucide-react";
import toast from "react-hot-toast";
import { uiStore } from "@/stores/uiStore";
import { canvasStore } from "@/stores/canvasStore";
import { NODE_CATALOG, TOOL_PRESETS, getNodeMeta } from "@/lib/catalog";
import { TEMPLATES, createTemplate } from "@/lib/templates";
import { downloadJSON } from "@/lib/files";
const PANEL_LABELS = {
  add: "添加节点",
  templates: "工作流模板",
  materials: "本地素材库",
  history: "画布快照",
  trash: "回收站",
  shortcuts: "键盘快捷键",
  tools: "创作工具箱",
  projects: "本地项目",
};
const SHORTCUTS = [
  ["⌘ / Ctrl + K", "搜索命令"],
  ["⌘ / Ctrl + S", "保存到本地"],
  ["⌘ / Ctrl + Z", "撤销"],
  ["⌘ / Ctrl + ⇧ + Z", "重做"],
  ["⌘ / Ctrl + A", "全选"],
  ["⌘ / Ctrl + C / X / V", "复制 / 剪切 / 粘贴节点"],
  ["⌘ / Ctrl + D", "复制节点"],
  ["⌘ / Ctrl + G", "编组"],
  ["⌘ / Ctrl + ⇧ + G", "解组"],
  ["⌘ / Ctrl + L", "按画布节点顺序连接"],
  ["⌘ / Ctrl + 0", "适合屏幕"],
  ["⌘ / Ctrl + 2", "定位所选节点"],
  ["⌘ / Ctrl + + / −", "缩放画布"],
  ["Alt + ⇧ + F", "整理画布"],
  ["V / H", "选择 / 抓手工具"],
  ["按住 Space", "临时抓手"],
  ["Shift + 拖拽", "框选节点"],
  ["方向键 / Shift + 方向键", "移动 1 / 16 像素"],
  ["Delete / Backspace", "删除所选内容"],
  ["Esc", "关闭面板 / 取消选择"],
];
export const WorkspacePanels = observer(() => {
  const panel = uiStore.panel;
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const upload = useRef<HTMLInputElement>(null);
  const { modal } = App.useApp();
  if (!panel) return null;
  const close = () =>
    runInAction(() => {
      uiStore.panel = null;
    });
  const add = (type: (typeof NODE_CATALOG)[number]["type"], data = {}) => {
    const id = canvasStore.addNode(type, uiStore.center, data);
    uiStore.focus([id]);
    close();
  };
  const confirm = (title: string, content: string, callback: () => void) =>
    modal.confirm({
      title,
      content,
      okText: "确认",
      cancelText: "取消",
      onOk: callback,
    });
  const filteredMaterials = canvasStore.materials.filter(
    (item) =>
      item.name.toLowerCase().includes(search.toLowerCase()) &&
      (filter === "all" || item.type === filter),
  );
  return (
    <div
      className={`panel-backdrop panel-${panel}`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <section
        className={`workspace-panel ${panel === "add" ? "node-picker-panel" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={PANEL_LABELS[panel]}
      >
        <div className="panel-heading">
          <div>
            <span className="eyebrow">YOUR CREATIVE WORKSPACE</span>
            <h2>{PANEL_LABELS[panel]}</h2>
          </div>
          <button
            className="icon-button"
            aria-label="关闭面板"
            title="关闭 Esc"
            onClick={close}
          >
            <X size={20} />
          </button>
        </div>
        {panel === "add" && (
          <>
            <p className="panel-description">
              每个想法，都有合适的起点。点击创建，或拖入画布。
            </p>
            <div className="node-picker-grid">
              {NODE_CATALOG.map((item) => (
                <button
                  key={item.type}
                  draggable
                  onDragStart={(event) => {
                    event.dataTransfer.setData(
                      "application/reactflow",
                      item.type,
                    );
                    event.dataTransfer.effectAllowed = "copy";
                  }}
                  onDragEnd={close}
                  onClick={() => add(item.type)}
                >
                  <span
                    style={{
                      color: item.color,
                      backgroundColor: `${item.color}12`,
                    }}
                  >
                    <item.icon size={22} />
                  </span>
                  <strong>{item.label}</strong>
                  <small>{item.description}</small>
                  <Plus size={14} />
                </button>
              ))}
            </div>
          </>
        )}
        {panel === "templates" && (
          <>
            <p className="panel-description">
              从一个清晰的工作流开始，再把它变成你的创作方式。
            </p>
            <div className="template-grid">
              {TEMPLATES.map((template) => (
                <button
                  key={template.id}
                  className="template-card"
                  onClick={() => {
                    const ids = canvasStore.insert(
                      createTemplate(template.id),
                      uiStore.center,
                      0,
                    );
                    uiStore.focus(ids);
                    close();
                  }}
                >
                  <div
                    className="template-art"
                    style={
                      {
                        "--template-color": template.color,
                      } as React.CSSProperties
                    }
                  >
                    {template.types.slice(0, 4).map((type, index) => {
                      const Icon = getNodeMeta(type).icon;
                      return (
                        <span key={index}>
                          <Icon size={24} />
                          <i />
                          <i />
                        </span>
                      );
                    })}
                    <div className="template-wire" />
                    <span className="template-arrow">
                      <ArrowUpRight size={18} />
                    </span>
                  </div>
                  <div>
                    <small>{template.category}</small>
                    <h3>{template.title}</h3>
                    <p>{template.description}</p>
                    <span>
                      {template.types.length} 个节点{" "}
                      <span>
                        使用模板 <ArrowUpRight size={12} />
                      </span>
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </>
        )}
        {panel === "tools" && (
          <>
            <p className="panel-description">
              预设会创建可编辑的流程节点。模型生成保留参数，不请求外部服务。
            </p>
            <div className="tool-grid">
              {TOOL_PRESETS.map((tool, index) => (
                <button
                  key={tool.id}
                  onClick={() =>
                    add("tool", { label: tool.label, toolType: tool.id })
                  }
                >
                  <span className={`tool-art tool-art-${index % 4}`}>
                    {index % 3 === 0 ? (
                      <Image size={30} />
                    ) : index % 3 === 1 ? (
                      <Video size={30} />
                    ) : (
                      <FileText size={30} />
                    )}
                  </span>
                  <strong>{tool.label}</strong>
                  <p>{tool.description}</p>
                  <span className="tool-open">
                    <Plus size={13} />
                    添加到画布
                  </span>
                </button>
              ))}
            </div>
          </>
        )}
        {panel === "materials" && (
          <>
            <div className="panel-toolbar">
              <div className="asset-search">
                <Search size={15} />
                <input
                  aria-label="搜索本地素材"
                  placeholder="搜索素材…"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </div>
              <button
                className="button"
                onClick={() => upload.current?.click()}
              >
                <Upload size={14} />
                导入素材
              </button>
            </div>
            <div className="filter-pills">
              {[
                ["all", "全部"],
                ["image", "图片"],
                ["video", "视频"],
                ["audio", "音频"],
              ].map(([type, label]) => (
                <button
                  className={filter === type ? "active" : ""}
                  key={type}
                  onClick={() => setFilter(type)}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="material-grid">
              {filteredMaterials.map((material) => (
                <div className="material-card" key={material.id}>
                  <button
                    className="material-preview"
                    onClick={() => {
                      const id = canvasStore.addMaterial(
                        material.id,
                        uiStore.center,
                      );
                      uiStore.focus([id]);
                      close();
                    }}
                  >
                    {material.type === "image" ? (
                      <img src={material.url} alt={material.name} />
                    ) : material.type === "video" ? (
                      <Video size={35} />
                    ) : (
                      <Mic size={35} />
                    )}
                    <span>
                      <Plus size={15} />
                      添加到画布
                    </span>
                  </button>
                  <div>
                    <span title={material.name}>{material.name}</span>
                    <button
                      className="icon-button"
                      title="从素材库移除"
                      aria-label={`移除素材 ${material.name}`}
                      onClick={() => canvasStore.removeMaterial(material.id)}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            {!filteredMaterials.length && (
              <div className="modal-empty">
                <Image size={40} />
                <p>把创作素材放在触手可及的地方</p>
                <span>导入本地图片、视频或音频；素材不会上传至服务器。</span>
              </div>
            )}
            <input
              type="file"
              multiple
              accept="image/*,video/*,audio/*"
              ref={upload}
              hidden
              onChange={async (event) => {
                try {
                  await canvasStore.importFiles(
                    Array.from(event.target.files || []),
                    uiStore.center,
                  );
                  toast.success("已导入素材并添加到画布");
                } catch (error) {
                  toast.error(
                    error instanceof Error ? error.message : "导入失败",
                  );
                }
                event.target.value = "";
              }}
            />
          </>
        )}
        {panel === "history" && (
          <>
            <div className="panel-toolbar">
              <p className="muted">保留最近 15 份快照，可随时恢复或导出。</p>
              <button
                className="button primary"
                onClick={() => {
                  canvasStore.saveVersion();
                  toast.success("快照已创建");
                }}
              >
                <Plus size={14} />
                创建快照
              </button>
            </div>
            <div className="version-list">
              {canvasStore.versions.map((version) => (
                <div key={version.id}>
                  <span className="version-icon">
                    <History size={19} />
                  </span>
                  <div>
                    <strong>{version.label}</strong>
                    <small>
                      {new Date(version.createdAt).toLocaleString("zh-CN")} ·{" "}
                      {version.state.nodes.length} 个节点
                    </small>
                  </div>
                  <button
                    className="button"
                    onClick={() =>
                      downloadJSON(version.state, `${version.label}.json`)
                    }
                  >
                    <Download size={13} />
                    导出
                  </button>
                  <button
                    className="button"
                    onClick={() =>
                      confirm(
                        "恢复画布快照？",
                        "当前操作可通过撤销恢复。",
                        () => {
                          canvasStore.restoreVersion(version.id);
                          uiStore.focus([]);
                          close();
                        },
                      )
                    }
                  >
                    <RotateCcw size={13} />
                    恢复
                  </button>
                </div>
              ))}
            </div>
            {!canvasStore.versions.length && (
              <div className="modal-empty">
                <History size={40} />
                <p>为创作留下一个存档点</p>
                <span>自动保存持续运行，快照由你主动创建。</span>
              </div>
            )}
          </>
        )}
        {panel === "trash" && (
          <>
            <div className="panel-toolbar">
              <p className="muted">
                保留最近 30 次删除。恢复节点时尝试重建原有连线。
              </p>
              <button
                className="button danger"
                disabled={!canvasStore.trash.length}
                onClick={() =>
                  confirm(
                    "清空回收站？",
                    "清空后无法从回收站恢复。",
                    canvasStore.emptyTrash,
                  )
                }
              >
                <Trash2 size={13} />
                清空
              </button>
            </div>
            <div className="version-list">
              {canvasStore.trash.map((entry) => (
                <div key={entry.id}>
                  <span className="version-icon">
                    <Trash2 size={19} />
                  </span>
                  <div>
                    <strong>
                      {entry.nodes.map((node) => node.data.label).join("、")}
                    </strong>
                    <small>
                      {new Date(entry.deletedAt).toLocaleString("zh-CN")} ·{" "}
                      {entry.nodes.length} 个节点
                    </small>
                  </div>
                  <button
                    className="button"
                    onClick={() => canvasStore.restoreTrash(entry.id)}
                  >
                    <RotateCcw size={13} />
                    恢复
                  </button>
                </div>
              ))}
            </div>
            {!canvasStore.trash.length && (
              <div className="modal-empty">
                <Check size={40} />
                <p>回收站是空的</p>
                <span>删除的节点会暂存在这里。</span>
              </div>
            )}
          </>
        )}
        {panel === "projects" && (
          <>
            <div className="panel-toolbar">
              <p className="muted">项目保存在当前浏览器，建议定期导出备份。</p>
              <button
                className="button primary"
                onClick={() => {
                  canvasStore.newProject();
                  close();
                }}
              >
                <FolderPlus size={14} />
                新建画布
              </button>
            </div>
            <div className="project-grid">
              {[
                {
                  id: canvasStore.projectId,
                  name: canvasStore.name,
                  updatedAt: Date.now(),
                  count: canvasStore.nodes.length,
                },
                ...canvasStore.projects
                  .filter((project) => project.id !== canvasStore.projectId)
                  .map((project) => ({
                    ...project,
                    count: project.state.nodes.length,
                  })),
              ].map((project) => (
                <div
                  className={`project-card ${project.id === canvasStore.projectId ? "current" : ""}`}
                  key={project.id}
                >
                  <button
                    onClick={() => {
                      if (project.id !== canvasStore.projectId)
                        canvasStore.switchProject(project.id);
                      close();
                    }}
                  >
                    <FolderPlus size={26} />
                    <strong>{project.name || "未命名画布"}</strong>
                    <small>
                      {project.count} 个节点 ·{" "}
                      {project.id === canvasStore.projectId
                        ? "当前画布"
                        : new Date(project.updatedAt).toLocaleDateString(
                            "zh-CN",
                          )}
                    </small>
                  </button>
                  <button
                    className="icon-button"
                    title="删除本地项目"
                    aria-label={`删除项目 ${project.name}`}
                    onClick={() =>
                      confirm(
                        "删除本地项目？",
                        "项目、快照和回收站将被永久删除，建议先导出备份。",
                        () => canvasStore.deleteProject(project.id),
                      )
                    }
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </>
        )}
        {panel === "shortcuts" && (
          <>
            <p className="panel-description">
              把注意力留给创作，让操作跟上思考。
            </p>
            <div className="shortcut-grid">
              {SHORTCUTS.map(([keys, label]) => (
                <div key={label}>
                  <span>{label}</span>
                  <kbd>{keys}</kbd>
                </div>
              ))}
            </div>
            <div className="panel-tip">
              在输入框内，复制、粘贴、撤销等快捷键保留原生文字编辑行为。
            </div>
          </>
        )}
        <div className="panel-bottom">
          <span>
            <span className="online-dot" /> 本地创作，自动保存
          </span>
          <span>Esc 关闭</span>
        </div>
      </section>
    </div>
  );
});

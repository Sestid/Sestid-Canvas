import { useRef, useState } from "react";
import { observer } from "mobx-react-lite";
import { App } from "antd";
import toast from "react-hot-toast";
import {
  ArrowUpRight,
  ChevronDown,
  Download,
  FolderOpen,
  Redo2,
  Save,
  Search,
  Undo2,
  Upload,
  Layers,
  Check,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { canvasStore } from "@/stores/canvasStore";
import { uiStore } from "@/stores/uiStore";
import { downloadJSON } from "@/lib/files";
export const IconButton = ({
  label,
  children,
  onClick,
  disabled = false,
  active = false,
}: {
  label: string;
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  active?: boolean;
}) => (
  <button
    className={`icon-button ${active ? "active" : ""}`}
    title={label}
    aria-label={label}
    onClick={onClick}
    disabled={disabled}
  >
    {children}
  </button>
);
const Header = observer(() => {
  const { modal } = App.useApp();
  const fileInput = useRef<HTMLInputElement>(null);
  const [menu, setMenu] = useState(false);
  const save = () => {
    void canvasStore
      .saveToStorage()
      .then(() => toast.success("已保存到本机"))
      .catch((error) => toast.error(error.message));
  };
  const importFile = async (file?: File) => {
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      canvasStore.validateImport(data);
      const dialog = modal.confirm({
        title: "导入画布",
        content:
          "可将文件添加到当前画布，或替换当前内容。替换前会保存一份快照。",
        okText: "添加到当前画布",
        cancelText: "取消",
        footer: (_, { OkBtn, CancelBtn }) => (
          <>
            <CancelBtn />
            <button
              className="button"
              onClick={() => {
                uiStore.focus(canvasStore.importCanvas(data, true));
                dialog.destroy();
              }}
            >
              替换当前画布
            </button>
            <OkBtn />
          </>
        ),
        onOk: () => {
          uiStore.focus(canvasStore.importCanvas(data, false, uiStore.center));
        },
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "无法导入此文件");
    }
  };
  return (
    <header className="workspace-header">
      <div className="brand">
        <span className="brand-mark">
          <Layers size={21} />
        </span>
        <span>
          SESTID<span className="brand-sub">CANVAS</span>
        </span>
      </div>
      <span className="header-divider" />
      <div className="project-name">
        <input
          aria-label="画布名称"
          value={canvasStore.name}
          onChange={(event) => canvasStore.rename(event.target.value)}
          placeholder="未命名画布"
        />
        <button
          className="icon-button"
          title="本地项目"
          aria-label="本地项目"
          onClick={() => uiStore.openPanel("projects")}
        >
          <ChevronDown size={15} />
        </button>
      </div>
      <div
        className="save-indicator"
        title={
          canvasStore.saveError || "数据仅保存在当前浏览器，可导出文件备份"
        }
      >
        {canvasStore.saveError ? (
          <>
            <AlertCircle size={13} />
            <span className="error-text">保存失败，请导出备份</span>
          </>
        ) : canvasStore.isSaving ? (
          <>
            <Loader2 size={13} className="spin" />
            保存中
          </>
        ) : (
          <>
            <Check size={13} />
            <span>{canvasStore.dirty ? "等待保存" : "已保存到本地"}</span>
          </>
        )}
      </div>
      <div className="header-actions">
        <IconButton label="搜索命令 ⌘K" onClick={uiStore.openCommandPalette}>
          <Search size={17} />
        </IconButton>
        <span className="header-divider" />
        <IconButton
          label="撤销 ⌘Z"
          disabled={!canvasStore.canUndo}
          onClick={canvasStore.undo}
        >
          <Undo2 size={17} />
        </IconButton>
        <IconButton
          label="重做 ⌘⇧Z"
          disabled={!canvasStore.canRedo}
          onClick={canvasStore.redo}
        >
          <Redo2 size={17} />
        </IconButton>
        <IconButton label="保存 ⌘S" onClick={save}>
          <Save size={17} />
        </IconButton>
        <div className="export-container">
          <button
            className="button export-button"
            onClick={() => setMenu(!menu)}
          >
            <ArrowUpRight size={15} /> 导入 / 导出 <ChevronDown size={13} />
          </button>
          {menu && (
            <>
              <button
                className="dismiss-layer"
                aria-label="关闭文件菜单"
                onClick={() => setMenu(false)}
              />
              <div className="dropdown file-menu">
                <button
                  onClick={() => {
                    fileInput.current?.click();
                    setMenu(false);
                  }}
                >
                  <Upload size={15} />
                  导入画布 JSON
                </button>
                <button
                  onClick={() => {
                    downloadJSON(
                      canvasStore.exportCanvas(),
                      `${canvasStore.name || "画布"}.json`,
                    );
                    setMenu(false);
                  }}
                >
                  <Download size={15} />
                  导出完整画布
                </button>
                <button
                  disabled={!canvasStore.selectedNodes.length}
                  onClick={() => {
                    downloadJSON(
                      canvasStore.exportCanvas(true),
                      "所选节点.json",
                    );
                    setMenu(false);
                  }}
                >
                  <Download size={15} />
                  导出所选节点
                </button>
                <button
                  onClick={() => {
                    canvasStore.saveVersion();
                    toast.success("已创建画布快照");
                    setMenu(false);
                  }}
                >
                  <Save size={15} />
                  创建快照
                </button>
                <button
                  onClick={() => {
                    uiStore.openPanel("projects");
                    setMenu(false);
                  }}
                >
                  <FolderOpen size={15} />
                  本地项目
                </button>
              </div>
            </>
          )}
        </div>
      </div>
      <input
        ref={fileInput}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={(event) => {
          void importFile(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
    </header>
  );
});
export default Header;

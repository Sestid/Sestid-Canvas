import { useState } from "react";
import { observer } from "mobx-react-lite";
import { runInAction } from "mobx";
import {
  ChevronDown,
  ChevronRight,
  ChevronsLeft,
  Folder,
  Search,
  SlidersHorizontal,
  LockKeyhole,
  PanelLeftClose,
} from "lucide-react";
import { canvasStore } from "@/stores/canvasStore";
import { uiStore } from "@/stores/uiStore";
import { getNodeMeta, isGroup, mediaUrl } from "@/lib/catalog";
import type { CustomNode } from "@/types/nodes";
const Sidebar = observer(() => {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  if (uiStore.sidebarCollapsed) return null;
  const matches = (node: CustomNode) =>
    (filter === "all" || node.type === filter) &&
    node.data.label.toLowerCase().includes(search.toLowerCase());
  const visible = canvasStore.nodes.filter(
    (node) =>
      matches(node) ||
      (isGroup(node.type) &&
        canvasStore.nodes.some(
          (child) => child.parentId === node.id && matches(child),
        )),
  );
  const row = (node: CustomNode, child = false) => {
    const meta = getNodeMeta(node.type);
    const Icon = meta.icon;
    const url = mediaUrl(node.data);
    const group = isGroup(node.type);
    const members = canvasStore.nodes.filter(
      (child) => child.parentId === node.id && matches(child),
    );
    return (
      <div key={node.id}>
        <button
          className={`asset-row ${node.selected ? "selected" : ""} ${child ? "child-row" : ""}`}
          onClick={() => {
            canvasStore.selectNode(node.id);
            uiStore.focus([node.id]);
          }}
        >
          {group ? (
            <span
              className="folder-chevron"
              onClick={(event) => {
                event.stopPropagation();
                const next = new Set(collapsed);
                if (next.has(node.id)) next.delete(node.id);
                else next.add(node.id);
                setCollapsed(next);
              }}
            >
              {collapsed.has(node.id) ? (
                <ChevronRight size={13} />
              ) : (
                <ChevronDown size={13} />
              )}
            </span>
          ) : (
            <span className="asset-line" />
          )}
          <span className="asset-thumb" style={{ color: meta.color }}>
            {url && node.type !== "audio" && node.type !== "video" ? (
              <img src={url} alt="" />
            ) : (
              <Icon size={16} />
            )}
          </span>
          <span className="asset-name">
            {node.data.label || meta.label}
            <small>{group ? `${members.length} 个节点` : meta.label}</small>
          </span>
          {node.data.locked && <LockKeyhole size={12} className="muted" />}
        </button>
        {group &&
          !collapsed.has(node.id) &&
          members.map((member) => row(member, true))}
      </div>
    );
  };
  const beginResize = (event: React.PointerEvent) => {
    const start = event.clientX;
    const width = uiStore.drawerWidth;
    const move = (next: PointerEvent) =>
      runInAction(() => {
        uiStore.drawerWidth = Math.min(
          400,
          Math.max(230, width + next.clientX - start),
        );
      });
    const finish = () => {
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", finish);
    };
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", finish);
  };
  return (
    <aside className="asset-drawer" style={{ width: uiStore.drawerWidth }}>
      <div className="drawer-title">
        <span>
          <Folder size={16} /> 画布资产
        </span>
        <button
          className="icon-button"
          aria-label="收起资产管理"
          title="收起资产管理"
          onClick={uiStore.toggleSidebar}
        >
          <PanelLeftClose size={16} />
        </button>
      </div>
      <div className="asset-search">
        <Search size={14} />
        <input
          aria-label="搜索资产"
          placeholder="搜索节点名称…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <kbd>⌘ K</kbd>
      </div>
      <div className="asset-filter">
        <span>节点类型</span>
        <div>
          <SlidersHorizontal size={12} />
          <select
            aria-label="筛选节点类型"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          >
            <option value="all">全部类型</option>
            {[...new Set(canvasStore.nodes.map((node) => node.type))].map(
              (type) => (
                <option key={type} value={type}>
                  {getNodeMeta(type).label}
                </option>
              ),
            )}
          </select>
        </div>
      </div>
      <div className="asset-list">
        {visible.filter((node) => !node.parentId).map((node) => row(node))}
        {visible.length === 0 && (
          <div className="drawer-empty">
            <Folder size={27} />
            <p>{search ? "没有匹配的节点" : "让第一个灵感落在画布上"}</p>
            <span>添加节点或导入素材，即可在这里管理</span>
          </div>
        )}
      </div>
      <div className="drawer-footer">
        <span>
          <span className="online-dot" />
          {canvasStore.nodes.filter((node) => !isGroup(node.type)).length}{" "}
          个节点
        </span>
        <button onClick={uiStore.toggleSidebar}>
          <ChevronsLeft size={13} />
          收起
        </button>
      </div>
      <div className="drawer-resize" onPointerDown={beginResize} />
    </aside>
  );
});
export default Sidebar;

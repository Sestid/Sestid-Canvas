import { observer } from "mobx-react-lite";
import {
  Copy,
  Clipboard,
  Trash2,
  Layers,
  Ungroup,
  LockKeyhole,
  Unlock,
  Maximize2,
  Pencil,
  Scissors,
  Plus,
} from "lucide-react";
import { canvasStore } from "@/stores/canvasStore";
import { uiStore } from "@/stores/uiStore";
import { isGroup, NODE_CATALOG } from "@/lib/catalog";
import { runInAction } from "mobx";
export const ContextMenu = observer(() => {
  const menu = uiStore.contextMenu;
  if (!menu) return null;
  const node = canvasStore.nodes.find((node) => node.id === menu.nodeId);
  const edge = canvasStore.edges.find((edge) => edge.id === menu.edgeId);
  const perform = (action: () => void) => {
    action();
    uiStore.hideContextMenu();
  };
  const row = (
    label: string,
    Icon: typeof Copy,
    action: () => void,
    shortcut = "",
    disabled = false,
    danger = false,
  ) => (
    <button
      key={label}
      disabled={disabled}
      className={danger ? "danger" : ""}
      onClick={() => perform(action)}
    >
      <Icon size={14} />
      <span>{label}</span>
      {shortcut && <kbd>{shortcut}</kbd>}
    </button>
  );
  const maxHeight = node ? 510 : 600;
  return (
    <>
      <button
        className="context-dismiss"
        aria-label="关闭右键菜单"
        onClick={uiStore.hideContextMenu}
        onContextMenu={(event) => {
          event.preventDefault();
          uiStore.hideContextMenu();
        }}
      />
      <div
        className="context-menu dropdown"
        role="menu"
        style={{
          left: Math.max(8, Math.min(menu.x, window.innerWidth - 232)),
          top: Math.max(
            8,
            Math.min(
              menu.y,
              window.innerHeight - Math.min(maxHeight, window.innerHeight - 16),
            ),
          ),
          maxHeight: "calc(100vh - 24px)",
        }}
      >
        {edge ? (
          <>
            <label className="context-label">
              连线备注
              <input
                autoFocus
                aria-label="连线备注"
                value={typeof edge.label === "string" ? edge.label : ""}
                placeholder="输入连线说明…"
                onChange={(event) =>
                  canvasStore.renameEdge(edge.id, event.target.value)
                }
              />
            </label>
            {row(
              "删除连线",
              Trash2,
              () => canvasStore.removeEdge(edge.id),
              "⌫",
              false,
              true,
            )}
          </>
        ) : node ? (
          <>
            <span className="context-caption">
              {canvasStore.selectedNodes.length > 1
                ? `已选 ${canvasStore.selectedNodes.length} 个节点`
                : node.data.label}
            </span>
            {row("复制", Copy, canvasStore.copySelection, "⌘ C")}
            {row(
              "剪切",
              Scissors,
              () => {
                canvasStore.copySelection();
                canvasStore.deleteNodes();
              },
              "⌘ X",
              !!node.data.locked,
            )}
            {row(
              "创建副本",
              Copy,
              () => {
                canvasStore.duplicate();
              },
              "⌘ D",
            )}
            {row(
              "重命名 / 属性",
              Pencil,
              () => {
                runInAction(() => {
                  uiStore.inspectorCollapsed = false;
                });
              },
              "",
              !!node.data.locked,
            )}
            {row(
              "定位所选",
              Maximize2,
              () =>
                uiStore.focus(canvasStore.selectedNodes.map((node) => node.id)),
              "⌘ 2",
            )}
            <hr />
            {!isGroup(node.type) &&
              row(
                "编组所选",
                Layers,
                () => {
                  canvasStore.groupSelected();
                },
                "⌘ G",
                !!node.parentId || !!node.data.locked,
              )}
            {isGroup(node.type) &&
              row(
                "解散分组",
                Ungroup,
                () => canvasStore.ungroup(),
                "⌘ ⇧ G",
                !!node.data.locked,
              )}
            {row(
              node.data.locked ? "解锁" : "锁定",
              node.data.locked ? Unlock : LockKeyhole,
              () => {
                const locked = !node.data.locked;
                canvasStore.selectedNodes.forEach((item) =>
                  canvasStore.updateNode(item.id, { locked }),
                );
              },
            )}
            <div className="context-colors">
              {[
                "#a5b4fc",
                "#c4a5f5",
                "#f3ac83",
                "#88d2b2",
                "#e9a9c6",
                "#d5bf91",
              ].map((color) => (
                <button
                  key={color}
                  disabled={node.data.locked}
                  title={`标签颜色 ${color}`}
                  style={{ backgroundColor: color }}
                  onClick={() =>
                    perform(() =>
                      canvasStore.selectedNodes.forEach((item) =>
                        canvasStore.updateNode(item.id, { color }),
                      ),
                    )
                  }
                />
              ))}
            </div>
            <hr />
            {row(
              isGroup(node.type) ? "删除分组及成员" : "删除所选节点",
              Trash2,
              () => canvasStore.deleteNodes(),
              "⌫",
              !!node.data.locked,
              true,
            )}
          </>
        ) : (
          <>
            <span className="context-caption">添加到画布</span>
            {NODE_CATALOG.filter((item) => !isGroup(item.type)).map((item) =>
              row(item.label, item.icon, () => {
                canvasStore.addNode(item.type, menu.position || uiStore.center);
              }),
            )}
            <hr />
            {row(
              "粘贴节点",
              Clipboard,
              () => {
                canvasStore.paste(menu.position);
              },
              "⌘ V",
              !canvasStore.hasClipboard,
            )}
            {row("更多节点与分组", Plus, () => uiStore.openPanel("add"))}
          </>
        )}
      </div>
    </>
  );
});

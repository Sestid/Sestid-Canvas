import { observer } from "mobx-react-lite";
import { X, Settings2 } from "lucide-react";
import { canvasStore } from "@/stores/canvasStore";
import { uiStore } from "@/stores/uiStore";
import { getNodeMeta } from "@/lib/catalog";
const Inspector = observer(() => {
  const node = canvasStore.getSelectedNode();
  return (
    <aside className="inspector">
      <div className="drawer-title">
        <span>
          <Settings2 size={16} />
          节点属性
        </span>
        <button
          className="icon-button"
          aria-label="关闭属性面板"
          onClick={uiStore.toggleInspector}
        >
          <X size={16} />
        </button>
      </div>
      {node ? (
        <div className="inspector-content">
          <label>
            名称
            <input
              value={node.data.label}
              disabled={node.data.locked}
              onChange={(event) =>
                canvasStore.updateNode(node.id, { label: event.target.value })
              }
            />
          </label>
          <label>
            类型<span>{getNodeMeta(node.type).label}</span>
          </label>
          <label>
            备注
            <textarea
              value={node.data.notes || ""}
              disabled={node.data.locked}
              onChange={(event) =>
                canvasStore.updateNode(node.id, { notes: event.target.value })
              }
              rows={4}
            />
          </label>
          <label>
            标签颜色
            <input
              type="color"
              disabled={node.data.locked}
              value={node.data.color || getNodeMeta(node.type).color}
              onChange={(event) =>
                canvasStore.updateNode(node.id, { color: event.target.value })
              }
            />
          </label>
          <label>
            位置
            <span>
              X {Math.round(canvasStore.absolutePosition(node).x)} / Y{" "}
              {Math.round(canvasStore.absolutePosition(node).y)}
            </span>
          </label>
          <label>
            创建时间
            <span>{new Date(node.data.createdAt).toLocaleString("zh-CN")}</span>
          </label>
          <button
            className="button"
            onClick={() =>
              canvasStore.updateNode(node.id, { locked: !node.data.locked })
            }
          >
            {node.data.locked ? "解锁节点" : "锁定节点"}
          </button>
        </div>
      ) : (
        <div className="modal-empty">
          <Settings2 size={28} />
          <p>选择节点后查看属性</p>
        </div>
      )}
    </aside>
  );
});
export default Inspector;

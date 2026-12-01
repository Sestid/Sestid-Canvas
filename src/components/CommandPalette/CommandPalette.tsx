import { useState, useEffect, useRef } from "react";
import { observer } from "mobx-react-lite";
import {
  Search,
  CornerDownLeft,
  Undo2,
  Redo2,
  LayoutGrid,
  Keyboard,
  Focus,
} from "lucide-react";
import { uiStore } from "@/stores/uiStore";
import { canvasStore } from "@/stores/canvasStore";
import { NODE_CATALOG, getNodeMeta } from "@/lib/catalog";
const CommandPalette = observer(() => {
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const commands = [
    ...NODE_CATALOG.map((item) => ({
      id: `add:${item.type}`,
      label: `添加${item.label}`,
      detail: item.description,
      icon: item.icon,
      action: () =>
        uiStore.focus([canvasStore.addNode(item.type, uiStore.center)]),
    })),
    ...canvasStore.nodes.map((node) => ({
      id: node.id,
      label: node.data.label,
      detail: `定位${getNodeMeta(node.type).label}节点`,
      icon: Focus,
      action: () => {
        canvasStore.selectNode(node.id);
        uiStore.focus([node.id]);
      },
    })),
    {
      id: "undo",
      label: "撤销",
      detail: "返回上一步",
      icon: Undo2,
      action: canvasStore.undo,
    },
    {
      id: "redo",
      label: "重做",
      detail: "恢复撤销的操作",
      icon: Redo2,
      action: canvasStore.redo,
    },
    {
      id: "arrange",
      label: "整理画布",
      detail: "根据连线自动分层排列",
      icon: LayoutGrid,
      action: () => {
        canvasStore.arrange();
        uiStore.focus([]);
      },
    },
    {
      id: "shortcuts",
      label: "快捷键",
      detail: "查看全部操作快捷键",
      icon: Keyboard,
      action: () => uiStore.openPanel("shortcuts"),
    },
  ].filter((command) =>
    `${command.label} ${command.detail} ${command.id}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  const execute = (index: number) => {
    const command = commands[index];
    if (!command) return;
    command.action();
    uiStore.closeCommandPalette();
  };
  const open = uiStore.commandPaletteOpen;
  useEffect(() => {
    if (open) {
      setSearch("");
      setSelected(0);
      setTimeout(() => input.current?.focus(), 0);
    }
  }, [open]);
  useEffect(() => {
    const row = document.querySelector(".command-list .selected");
    row?.scrollIntoView({ block: "nearest" });
  }, [selected]);
  if (!uiStore.commandPaletteOpen) return null;
  return (
    <div
      className="command-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) uiStore.closeCommandPalette();
      }}
    >
      <div
        className="command-palette"
        role="dialog"
        aria-label="搜索命令"
        aria-modal="true"
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setSelected((current) =>
              commands.length ? (current + 1) % commands.length : 0,
            );
          }
          if (event.key === "ArrowUp") {
            event.preventDefault();
            setSelected((current) =>
              commands.length
                ? (current - 1 + commands.length) % commands.length
                : 0,
            );
          }
          if (event.key === "Enter") {
            event.preventDefault();
            execute(selected);
          }
        }}
      >
        <div className="command-search">
          <Search size={20} />
          <input
            aria-label="搜索命令或节点"
            ref={input}
            placeholder="搜索命令、添加节点或定位资产…"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setSelected(0);
            }}
          />
          <kbd>Esc</kbd>
        </div>
        <div className="command-list">
          {commands.map((command, index) => (
            <button
              className={selected === index ? "selected" : ""}
              key={command.id}
              onMouseEnter={() => setSelected(index)}
              onClick={() => execute(index)}
            >
              <command.icon size={18} />
              <span>
                {command.label}
                <small>{command.detail}</small>
              </span>
              {selected === index && <CornerDownLeft size={15} />}
            </button>
          ))}
          {!commands.length && (
            <div className="modal-empty">
              <p>没有找到匹配的命令或节点</p>
            </div>
          )}
        </div>
        <div className="command-footer">
          <span>↑ ↓ 选择</span>
          <span>Enter 执行</span>
          <span>⌘ K 快速打开</span>
        </div>
      </div>
    </div>
  );
});
export default CommandPalette;

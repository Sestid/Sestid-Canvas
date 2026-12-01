import { useRef, useState, useEffect } from "react";
import { observer } from "mobx-react-lite";
import { toJS, runInAction } from "mobx";
import {
  ReactFlow,
  Background,
  MiniMap,
  BackgroundVariant,
  SelectionMode,
  useReactFlow,
  useViewport,
  type NodeTypes,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  Plus,
  Upload,
  LayoutTemplate,
  Wrench,
  FolderOpen,
  History,
  Keyboard,
  MousePointer2,
  Hand,
  Map,
  Spline,
  Magnet,
  ZoomIn,
  ZoomOut,
  Maximize,
  LayoutGrid,
  PanelLeft,
  Trash2,
  Layers,
  Copy,
  AlignLeft,
  AlignRight,
  AlignStartVertical,
  AlignEndVertical,
  Columns2,
  Rows2,
  Settings2,
  Sparkles,
  ArrowUpRight,
  Ungroup,
  Focus,
  Download,
  Circle,
} from "lucide-react";
import toast from "react-hot-toast";
import { canvasStore } from "@/stores/canvasStore";
import { uiStore } from "@/stores/uiStore";
import type { NodeType } from "@/types/nodes";
import { getNodeMeta, NODE_CATALOG } from "@/lib/catalog";
import { editableTarget, downloadJSON } from "@/lib/files";
import StudioNode from "@/components/Nodes/StudioNode/StudioNode";
import { ContextMenu } from "@/components/Workspace/ContextMenu";
import { IconButton } from "@/components/Header/Header";
import Inspector from "@/components/Inspector/Inspector";
const nodeTypes: NodeTypes = Object.fromEntries(
  NODE_CATALOG.map((item) => [item.type, StudioNode]),
);
const Canvas = observer(() => {
  const wrapper = useRef<HTMLDivElement>(null);
  const upload = useRef<HTMLInputElement>(null);
  const {
    screenToFlowPosition,
    fitView,
    zoomIn,
    zoomOut,
    zoomTo,
    setViewport,
  } = useReactFlow();
  const { zoom } = useViewport();
  const [zoomMenu, setZoomMenu] = useState(false);
  const [settings, setSettings] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const nodes = toJS(canvasStore.nodes);
  const edges = toJS(canvasStore.edges).map((edge) => ({
    ...edge,
    hidden: !uiStore.showEdges,
  }));
  const request = uiStore.focusRequest;
  const viewportRevision = canvasStore.viewportRevision;
  const hand = uiStore.mode === "hand" || uiStore.spacePressed;
  const selected = canvasStore.selectedNodes;
  const center = () => {
    const rect = wrapper.current?.getBoundingClientRect();
    return screenToFlowPosition({
      x: rect ? rect.x + rect.width / 2 - 160 : 400,
      y: rect ? rect.y + rect.height / 2 - 120 : 300,
    });
  };
  useEffect(() => {
    void setViewport(toJS(canvasStore.viewport));
  }, [viewportRevision, setViewport]);
  useEffect(() => {
    if (!request) return;
    const frame = requestAnimationFrame(() => {
      void fitView({
        nodes: request.ids.length
          ? request.ids.map((id) => ({ id }))
          : undefined,
        padding: 0.22,
        duration: 350,
        maxZoom: 1.05,
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [request, fitView]);
  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      if (
        editableTarget(event.target) ||
        uiStore.panel ||
        uiStore.fullscreenNodeId ||
        uiStore.imageEditorId ||
        uiStore.commandPaletteOpen
      )
        return;
      if (event.metaKey || event.ctrlKey) {
        if (event.key === "0") {
          event.preventDefault();
          void fitView({ padding: 0.2, duration: 300 });
        }
        if (event.key === "2") {
          event.preventDefault();
          void fitView({
            nodes: canvasStore.selectedNodes,
            padding: 0.3,
            duration: 300,
          });
        }
        if (event.key === "=" || event.key === "+") {
          event.preventDefault();
          void zoomIn({ duration: 150 });
        }
        if (event.key === "-") {
          event.preventDefault();
          void zoomOut({ duration: 150 });
        }
      }
    };
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  }, [fitView, zoomIn, zoomOut]);
  const importFiles = async (files: File[], position = center()) => {
    try {
      const count = await canvasStore.importFiles(files, position);
      toast.success(`已导入 ${count} 个素材`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "导入失败");
    }
  };
  const updateCenter = () =>
    runInAction(() => {
      uiStore.center = center();
    });
  return (
    <main
      ref={wrapper}
      className={`canvas-workspace ${hand ? "hand-mode" : ""}`}
      tabIndex={0}
      aria-label="创作画布"
      onPointerDownCapture={(event) => {
        updateCenter();
        if (
          !editableTarget(event.target) &&
          !(event.target as Element).closest("button,video,audio")
        )
          wrapper.current?.focus({ preventScroll: true });
      }}
      onPointerMove={(event) => {
        const position = screenToFlowPosition({
          x: event.clientX,
          y: event.clientY,
        });
        runInAction(() => {
          uiStore.pointer = position;
        });
      }}
      onDragEnter={(event) => {
        if (event.dataTransfer.types.includes("Files")) setDragOver(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node))
          setDragOver(false);
      }}
    >
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodesChange={canvasStore.onNodesChange}
        onEdgesChange={canvasStore.onEdgesChange}
        onConnect={(connection) => {
          if (!canvasStore.onConnect(connection))
            toast.error("无法连接：不支持重复引用或循环连线");
        }}
        isValidConnection={(connection) => canvasStore.canConnect(connection)}
        onNodeDragStart={() => canvasStore.checkpoint()}
        onNodeDragStop={(_, node, dragged) =>
          canvasStore.finishDrag(
            (dragged.length ? dragged : [node]).map((item) => item.id),
          )
        }
        onNodeContextMenu={(event, node) => {
          event.preventDefault();
          if (!node.selected) canvasStore.selectNode(node.id);
          uiStore.showContextMenu(event.clientX, event.clientY, node.id);
        }}
        onEdgeContextMenu={(event, edge) => {
          event.preventDefault();
          uiStore.showContextMenu(
            event.clientX,
            event.clientY,
            undefined,
            undefined,
            edge.id,
          );
        }}
        onEdgeDoubleClick={(event, edge) => {
          event.preventDefault();
          uiStore.showContextMenu(
            event.clientX,
            event.clientY,
            undefined,
            undefined,
            edge.id,
          );
        }}
        onPaneContextMenu={(event) => {
          event.preventDefault();
          uiStore.showContextMenu(
            event.clientX,
            event.clientY,
            undefined,
            screenToFlowPosition({ x: event.clientX, y: event.clientY }),
          );
        }}
        onPaneClick={() => {
          canvasStore.selectNode(null);
          uiStore.hideContextMenu();
          setZoomMenu(false);
          setSettings(false);
        }}
        onDoubleClick={(event) => {
          if (
            (event.target as Element).classList.contains("react-flow__pane")
          ) {
            const id = canvasStore.addNode(
              "text",
              screenToFlowPosition({ x: event.clientX, y: event.clientY }),
            );
            canvasStore.selectNode(id);
          }
        }}
        onDragOver={(event) => {
          event.preventDefault();
          event.dataTransfer.dropEffect = "copy";
        }}
        onDrop={(event) => {
          event.preventDefault();
          setDragOver(false);
          const position = screenToFlowPosition({
            x: event.clientX,
            y: event.clientY,
          });
          const type = event.dataTransfer.getData(
            "application/reactflow",
          ) as NodeType;
          if (type) canvasStore.addNode(type, position);
          else void importFiles(Array.from(event.dataTransfer.files), position);
        }}
        defaultViewport={toJS(canvasStore.viewport)}
        onMoveEnd={(_, viewport) => {
          canvasStore.setViewport(viewport);
          updateCenter();
        }}
        snapToGrid={uiStore.snapToGrid}
        snapGrid={[16, 16]}
        minZoom={0.1}
        maxZoom={5}
        selectionMode={SelectionMode.Partial}
        selectionKeyCode="Shift"
        multiSelectionKeyCode={["Meta", "Control", "Shift"]}
        panOnDrag={hand ? true : [1, 2]}
        selectionOnDrag={!hand}
        nodesDraggable={!hand}
        nodesConnectable={!hand}
        elementsSelectable={!hand}
        panActivationKeyCode={null}
        deleteKeyCode={null}
        zoomOnDoubleClick={false}
        panOnScroll
        zoomOnScroll={false}
        zoomOnPinch
        zoomActivationKeyCode={["Meta", "Control"]}
        colorMode="dark"
        proOptions={{ hideAttribution: true }}
        className="studio-flow"
      >
        {uiStore.showDots && (
          <Background
            variant={BackgroundVariant.Dots}
            gap={24}
            size={1}
            color="#303238"
            bgColor="#151618"
          />
        )}
        {uiStore.showMiniMap && (
          <MiniMap
            position="bottom-right"
            pannable
            zoomable
            nodeColor={(node) => getNodeMeta(node.type).color}
            maskColor="rgba(12,13,15,.75)"
          />
        )}
      </ReactFlow>
      {!nodes.length && (
        <div className="canvas-empty">
          <div className="empty-orbit">
            <span />
            <span />
            <div>
              <Sparkles size={31} strokeWidth={1.3} />
            </div>
            <span />
          </div>
          <span className="eyebrow">A SPACE FOR EVERY IDEA</span>
          <h1>让灵感，自由发生。</h1>
          <p>
            从一段文字、一张图片，或一个完整的故事开始。
            <br />
            把想法连接起来，让创作顺着画布生长。
          </p>
          <div>
            <button
              className="button primary"
              onClick={() => uiStore.openPanel("add")}
            >
              <Plus size={16} />
              添加第一个节点
            </button>
            <button
              className="button"
              onClick={() => uiStore.openPanel("templates")}
            >
              <LayoutTemplate size={15} />
              从模板开始
            </button>
          </div>
          <span className="empty-hint">
            双击空白处创建文本 · 拖入文件导入素材
          </span>
        </div>
      )}
      <div className="canvas-top-hint">
        <span className="canvas-breadcrumb">
          工作空间 <span>/</span> {canvasStore.name || "未命名画布"}
        </span>
        <button
          className="canvas-help"
          onClick={() => uiStore.openPanel("shortcuts")}
        >
          <Keyboard size={13} />
          <span>操作指南</span>
        </button>
      </div>
      {selected.length > 1 && (
        <div className="multi-toolbar">
          <span>{selected.length} 已选</span>
          <IconButton
            label="编组"
            onClick={() => {
              canvasStore.groupSelected();
            }}
          >
            <Layers size={15} />
          </IconButton>
          <IconButton label="解组" onClick={() => canvasStore.ungroup()}>
            <Ungroup size={15} />
          </IconButton>
          <IconButton
            label="复制所选"
            onClick={() => {
              canvasStore.duplicate();
            }}
          >
            <Copy size={15} />
          </IconButton>
          <i />
          {(
            [
              { label: "左对齐", direction: "left", icon: AlignLeft },
              { label: "右对齐", direction: "right", icon: AlignRight },
              { label: "顶部对齐", direction: "top", icon: AlignStartVertical },
              {
                label: "底部对齐",
                direction: "bottom",
                icon: AlignEndVertical,
              },
              { label: "水平分布", direction: "horizontal", icon: Columns2 },
              { label: "垂直分布", direction: "vertical", icon: Rows2 },
            ] as const
          ).map((item) => (
            <IconButton
              key={item.direction}
              label={item.label}
              onClick={() => canvasStore.align(item.direction)}
            >
              <item.icon size={15} />
            </IconButton>
          ))}
          <i />
          <IconButton
            label="导出所选"
            onClick={() =>
              downloadJSON(canvasStore.exportCanvas(true), "所选节点.json")
            }
          >
            <Download size={15} />
          </IconButton>
          <IconButton
            label="删除所选"
            onClick={() => canvasStore.deleteNodes()}
          >
            <Trash2 size={15} />
          </IconButton>
        </div>
      )}
      <div className="canvas-bottom">
        <div className="navigation-controls">
          {uiStore.sidebarCollapsed && (
            <>
              <IconButton label="资产管理" onClick={uiStore.toggleSidebar}>
                <PanelLeft size={16} />
              </IconButton>
              <i />
            </>
          )}
          <IconButton
            label="选择工具 V"
            active={!hand}
            onClick={() =>
              runInAction(() => {
                uiStore.mode = "move";
              })
            }
          >
            <MousePointer2 size={16} />
          </IconButton>
          <IconButton
            label="抓手工具 H"
            active={hand}
            onClick={() =>
              runInAction(() => {
                uiStore.mode = "hand";
              })
            }
          >
            <Hand size={16} />
          </IconButton>
          <i />
          <IconButton
            label="整理画布 Alt⇧F"
            onClick={() => {
              canvasStore.arrange(selected.length > 1);
              uiStore.focus(
                selected.length > 1 ? selected.map((node) => node.id) : [],
              );
            }}
          >
            <LayoutGrid size={16} />
          </IconButton>
          <IconButton
            label="画布小地图"
            active={uiStore.showMiniMap}
            onClick={() =>
              runInAction(() => {
                uiStore.showMiniMap = !uiStore.showMiniMap;
              })
            }
          >
            <Map size={16} />
          </IconButton>
          <IconButton
            label={uiStore.showEdges ? "隐藏连线" : "显示连线"}
            active={uiStore.showEdges}
            onClick={() =>
              runInAction(() => {
                uiStore.showEdges = !uiStore.showEdges;
              })
            }
          >
            <Spline size={16} />
          </IconButton>
          <IconButton
            label="网格吸附"
            active={uiStore.snapToGrid}
            onClick={() =>
              runInAction(() => {
                uiStore.snapToGrid = !uiStore.snapToGrid;
              })
            }
          >
            <Magnet size={16} />
          </IconButton>
          <i />
          <div className="zoom-control">
            <button
              className="zoom-value"
              title="缩放比例"
              aria-label="缩放比例"
              onClick={() => {
                setZoomMenu(!zoomMenu);
                setSettings(false);
              }}
            >
              {Math.round(zoom * 100)}%<ChevronDownSmall />
            </button>
            {zoomMenu && (
              <div className="dropdown zoom-menu">
                <button onClick={() => void zoomIn({ duration: 180 })}>
                  <ZoomIn size={14} />
                  放大
                </button>
                <button onClick={() => void zoomOut({ duration: 180 })}>
                  <ZoomOut size={14} />
                  缩小
                </button>
                <button
                  onClick={() => {
                    void fitView({ padding: 0.22, duration: 300 });
                    setZoomMenu(false);
                  }}
                >
                  <Maximize size={14} />
                  适合屏幕
                </button>
                <button
                  disabled={!selected.length}
                  onClick={() => {
                    uiStore.focus(selected.map((node) => node.id));
                    setZoomMenu(false);
                  }}
                >
                  <Focus size={14} />
                  定位所选
                </button>
                {[0.5, 1, 2, 5].map((value) => (
                  <button
                    key={value}
                    onClick={() => {
                      void zoomTo(value, { duration: 200 });
                      setZoomMenu(false);
                    }}
                  >
                    {value * 100}%
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
        <div className="canvas-toolbox">
          <button
            className={`toolbox-add ${uiStore.panel === "add" ? "active" : ""}`}
            title="添加节点"
            aria-label="添加节点"
            onClick={() => {
              updateCenter();
              uiStore.openPanel("add");
            }}
          >
            <Plus size={23} />
          </button>
          <i />
          {(
            [
              { panel: "tools", label: "工具箱", icon: Wrench },
              { panel: "materials", label: "素材库", icon: FolderOpen },
              { panel: "templates", label: "模板", icon: LayoutTemplate },
              { panel: "history", label: "快照", icon: History },
            ] as const
          ).map((item) => (
            <button
              key={item.panel}
              className={uiStore.panel === item.panel ? "active" : ""}
              onClick={() => {
                updateCenter();
                uiStore.openPanel(item.panel);
              }}
            >
              <item.icon size={18} />
              <span>{item.label}</span>
            </button>
          ))}
          <i />
          <button
            title="上传素材"
            aria-label="上传素材"
            onClick={() => upload.current?.click()}
          >
            <Upload size={18} />
            <span>上传</span>
          </button>
        </div>
        <div className="canvas-secondary">
          <IconButton
            label="回收站"
            active={uiStore.panel === "trash"}
            onClick={() => uiStore.openPanel("trash")}
          >
            <Trash2 size={16} />
          </IconButton>
          <div className="settings-container">
            <IconButton
              label="画布设置"
              active={settings}
              onClick={() => {
                setSettings(!settings);
                setZoomMenu(false);
              }}
            >
              <Settings2 size={16} />
            </IconButton>
            {settings && (
              <div className="dropdown settings-menu">
                <button
                  onClick={() =>
                    runInAction(() => {
                      uiStore.showDots = !uiStore.showDots;
                    })
                  }
                >
                  <Circle size={13} />
                  {uiStore.showDots ? "隐藏" : "显示"}网格背景
                </button>
                <button onClick={uiStore.toggleInspector}>
                  <Settings2 size={13} />
                  {uiStore.inspectorCollapsed ? "显示" : "隐藏"}属性面板
                </button>
                <button
                  onClick={() => {
                    uiStore.openPanel("shortcuts");
                    setSettings(false);
                  }}
                >
                  <Keyboard size={13} />
                  快捷键说明
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
      <div className="canvas-footnote">
        <span>
          {hand
            ? "抓手模式 · 拖动平移"
            : "Shift 框选 · Space 平移 · ⌘ 滚轮缩放"}
        </span>
        <span>
          SESTID CANVAS <ArrowUpRight size={10} />
        </span>
      </div>
      {!uiStore.inspectorCollapsed && <Inspector />}
      {dragOver && (
        <div className="file-drop-indicator">
          <Upload size={35} />
          <h2>放开，素材即刻进入画布</h2>
          <p>图片、视频、音频、TXT、Markdown</p>
        </div>
      )}
      <input
        ref={upload}
        type="file"
        multiple
        hidden
        accept="image/*,video/*,audio/*,.txt,.md"
        onChange={(event) => {
          void importFiles(Array.from(event.target.files || []));
          event.target.value = "";
        }}
      />
      <ContextMenu />
    </main>
  );
});
function ChevronDownSmall() {
  return <span className="chevron-small">⌄</span>;
}
export default Canvas;

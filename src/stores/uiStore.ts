import { makeAutoObservable } from "mobx";
import type { XYPosition } from "@xyflow/react";
export type WorkspacePanel =
  | "add"
  | "templates"
  | "materials"
  | "history"
  | "trash"
  | "shortcuts"
  | "tools"
  | "projects"
  | null;
class UIStore {
  sidebarCollapsed = false;
  drawerWidth = 276;
  inspectorCollapsed = true;
  commandPaletteOpen = false;
  contextMenu: {
    x: number;
    y: number;
    nodeId?: string;
    edgeId?: string;
    position?: XYPosition;
  } | null = null;
  panel: WorkspacePanel = null;
  mode: "move" | "hand" = "move";
  spacePressed = false;
  showMiniMap = false;
  showEdges = true;
  snapToGrid = true;
  showDots = true;
  fullscreenNodeId: string | null = null;
  imageEditorId: string | null = null;
  focusRequest: { ids: string[]; nonce: number } | null = null;
  pointer: XYPosition = { x: 0, y: 0 };
  center: XYPosition = { x: 100, y: 100 };
  constructor() {
    makeAutoObservable(this, {}, { autoBind: true });
  }
  toggleSidebar() {
    this.sidebarCollapsed = !this.sidebarCollapsed;
  }
  toggleInspector() {
    this.inspectorCollapsed = !this.inspectorCollapsed;
  }
  openCommandPalette() {
    this.commandPaletteOpen = true;
    this.contextMenu = null;
  }
  closeCommandPalette() {
    this.commandPaletteOpen = false;
  }
  showContextMenu(
    x: number,
    y: number,
    nodeId?: string,
    position?: XYPosition,
    edgeId?: string,
  ) {
    this.contextMenu = { x, y, nodeId, position, edgeId };
  }
  hideContextMenu() {
    this.contextMenu = null;
  }
  openPanel(panel: WorkspacePanel) {
    this.panel = this.panel === panel ? null : panel;
    this.contextMenu = null;
  }
  focus(ids: string[]) {
    this.focusRequest = { ids, nonce: Date.now() };
  }
  closeOverlays() {
    this.panel = null;
    this.contextMenu = null;
    this.commandPaletteOpen = false;
    this.fullscreenNodeId = null;
    this.imageEditorId = null;
  }
}
export const uiStore = new UIStore();

import { makeAutoObservable, runInAction, toJS } from "mobx";
import {
  applyNodeChanges,
  applyEdgeChanges,
  type NodeChange,
  type EdgeChange,
  type Connection,
  type XYPosition,
  type Viewport,
} from "@xyflow/react";
import type {
  CustomNode,
  CustomEdge,
  NodeType,
  CustomNodeData,
  MediaVersion,
} from "@/types/nodes";
import { defaultData, getNodeMeta, isGroup, newId } from "@/lib/catalog";
import { readDocument, writeDocument } from "@/lib/storage";
import { readFile } from "@/lib/files";

interface Snapshot {
  nodes: CustomNode[];
  edges: CustomEdge[];
  name: string;
}
interface TrashEntry {
  id: string;
  nodes: CustomNode[];
  edges: CustomEdge[];
  deletedAt: number;
  absolutePositions?: Record<string, XYPosition>;
}
interface SavedVersion {
  id: string;
  label: string;
  createdAt: number;
  state: Snapshot;
}
interface Material {
  id: string;
  type: "image" | "video" | "audio";
  name: string;
  url: string;
  createdAt: number;
}
interface LocalProject {
  id: string;
  name: string;
  updatedAt: number;
  state: Snapshot;
  viewport: Viewport;
  trash: TrashEntry[];
  versions: SavedVersion[];
}
interface Workspace {
  activeId: string;
  projects: LocalProject[];
  materials: Material[];
}
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value));
const validType = (value: unknown): value is NodeType =>
  [
    "text",
    "image",
    "video",
    "audio",
    "script",
    "tool",
    "scene",
    "role",
    "prop",
    "storyboard",
    "video-merge",
    "3d-scene",
    "group",
    "asset-group",
  ].includes(String(value));
const finite = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value);
const safeMedia = (value: unknown) =>
  typeof value === "string" &&
  /^(data:(image|video|audio)\/|https?:\/\/)/i.test(value)
    ? value
    : undefined;

export class CanvasStore {
  nodes: CustomNode[] = [];
  edges: CustomEdge[] = [];
  selectedNodeId: string | null = null;
  name = "未命名画布";
  projectId: string = newId();
  viewport: Viewport = { x: 0, y: 0, zoom: 1 };
  viewportRevision = 0;
  isSaving = false;
  isReady = false;
  lastSaved: number | null = null;
  saveError: string | null = null;
  private loadFailed = false;
  revision = 0;
  savedRevision = 0;
  trash: TrashEntry[] = [];
  versions: SavedVersion[] = [];
  materials: Material[] = [];
  projects: LocalProject[] = [];
  private past: string[] = [];
  private future: string[] = [];
  private clipboard: Snapshot | null = null;
  private pasteCount = 0;
  private lastEditKey = "";
  private lastEditTime = 0;
  private loadPromise: Promise<void> | null = null;
  constructor() {
    makeAutoObservable(this, {}, { autoBind: true });
  }
  get selectedNodes() {
    return this.nodes.filter((node) => node.selected);
  }
  get canUndo() {
    return this.past.length > 0;
  }
  get canRedo() {
    return this.future.length > 0;
  }
  get hasClipboard() {
    return !!this.clipboard?.nodes.length;
  }
  get dirty() {
    return this.revision !== this.savedRevision;
  }
  get snapshot(): Snapshot {
    return clone({ nodes: this.nodes, edges: this.edges, name: this.name });
  }
  checkpoint(key = "") {
    const now = Date.now();
    if (!key || key !== this.lastEditKey || now - this.lastEditTime > 700) {
      this.past.push(JSON.stringify(this.snapshot));
      if (this.past.length > 40) this.past.shift();
    }
    this.future = [];
    this.lastEditKey = key;
    this.lastEditTime = now;
    this.revision++;
  }
  undo() {
    const state = this.past.pop();
    if (!state) return;
    this.future.push(JSON.stringify(this.snapshot));
    this.applySnapshot(JSON.parse(state));
    this.lastEditKey = "";
    this.revision++;
  }
  redo() {
    const state = this.future.pop();
    if (!state) return;
    this.past.push(JSON.stringify(this.snapshot));
    this.applySnapshot(JSON.parse(state));
    this.lastEditKey = "";
    this.revision++;
  }
  private applySnapshot(state: Snapshot) {
    this.nodes = clone(state.nodes);
    this.edges = clone(state.edges);
    this.name = state.name;
    this.selectedNodeId = this.nodes.find((node) => node.selected)?.id || null;
  }
  createNode(
    type: NodeType,
    position: XYPosition,
    data: Partial<CustomNodeData> = {},
  ): CustomNode {
    return {
      id: newId(),
      type,
      position,
      data: { ...defaultData(type), ...data, type },
      style: {
        width: type === "storyboard" ? 680 : isGroup(type) ? 820 : 340,
        ...(isGroup(type) ? { height: 500 } : {}),
      },
      ...(isGroup(type) ? { zIndex: -1 } : {}),
    };
  }
  addNode(
    type: NodeType,
    position: XYPosition,
    data: Partial<CustomNodeData> = {},
  ) {
    if (!validType(type)) return "";
    this.checkpoint();
    const node = this.createNode(type, position, data);
    this.selectNode(null);
    node.selected = true;
    this.nodes.push(node);
    this.selectedNodeId = node.id;
    return node.id;
  }
  updateNode(nodeId: string, data: Partial<CustomNodeData>) {
    const node = this.nodes.find((item) => item.id === nodeId);
    if (!node || (node.data.locked && data.locked !== false)) return;
    this.checkpoint(`edit:${nodeId}:${Object.keys(data).join(",")}`);
    node.data = { ...node.data, ...data, updatedAt: Date.now() };
    if ("locked" in data) {
      node.draggable = !data.locked;
      node.connectable = !data.locked;
    }
  }
  rename(name: string) {
    if (name === this.name) return;
    this.checkpoint("name");
    this.name = name;
  }
  selectNode(nodeId: string | null, additive = false) {
    this.nodes.forEach((node) => {
      node.selected = additive
        ? node.id === nodeId
          ? !node.selected
          : node.selected
        : node.id === nodeId;
    });
    this.selectedNodeId = this.nodes.find((node) => node.selected)?.id || null;
  }
  selectAll() {
    this.nodes.forEach((node) => {
      node.selected = true;
    });
    this.selectedNodeId = this.nodes[0]?.id || null;
  }
  getSelectedNode() {
    return this.nodes.find((node) => node.id === this.selectedNodeId) || null;
  }
  absolutePosition(node: CustomNode): XYPosition {
    const parent = node.parentId
      ? this.nodes.find((item) => item.id === node.parentId)
      : undefined;
    if (!parent) return node.position;
    const parentPosition = this.absolutePosition(parent);
    return {
      x: node.position.x + parentPosition.x,
      y: node.position.y + parentPosition.y,
    };
  }
  onNodesChange(changes: NodeChange<CustomNode>[]) {
    const removals = changes.filter((change) => change.type === "remove");
    if (removals.length) this.deleteNodes(removals.map((change) => change.id));
    const updates = changes.filter((change) => change.type !== "remove");
    if (
      updates.some(
        (change) => change.type === "dimensions" && change.resizing === true,
      )
    )
      this.checkpoint("resize");
    this.nodes = applyNodeChanges(updates, toJS(this.nodes));
    if (
      updates.some(
        (change) => change.type === "position" && change.dragging === false,
      )
    )
      this.revision++;
    this.selectedNodeId = this.nodes.find((node) => node.selected)?.id || null;
  }
  onEdgesChange(changes: EdgeChange[]) {
    if (changes.some((change) => change.type === "remove")) this.checkpoint();
    this.edges = applyEdgeChanges(changes, toJS(this.edges));
  }
  canConnect(connection: Pick<Connection, "source" | "target">) {
    if (connection.source === connection.target) return false;
    const source = this.nodes.find((node) => node.id === connection.source);
    const target = this.nodes.find((node) => node.id === connection.target);
    if (
      !source ||
      !target ||
      isGroup(source.type) ||
      isGroup(target.type) ||
      source.data.locked ||
      target.data.locked
    )
      return false;
    if (
      this.edges.some(
        (edge) =>
          edge.source === connection.source &&
          edge.target === connection.target,
      )
    )
      return false;
    const seen = new Set<string>();
    const queue = [connection.target];
    while (queue.length) {
      const id = queue.pop()!;
      if (id === connection.source) return false;
      if (seen.has(id)) continue;
      seen.add(id);
      this.edges
        .filter((edge) => edge.source === id)
        .forEach((edge) => queue.push(edge.target));
    }
    return true;
  }
  onConnect(connection: Connection) {
    if (!this.canConnect(connection)) return false;
    this.checkpoint();
    this.edges.push({
      ...connection,
      id: newId(),
      type: "smoothstep",
      markerEnd: { type: "arrowclosed" },
    });
    return true;
  }
  removeEdge(id: string) {
    this.checkpoint();
    this.edges = this.edges.filter((edge) => edge.id !== id);
  }
  renameEdge(id: string, label: string) {
    this.checkpoint(`edge:${id}`);
    const edge = this.edges.find((edge) => edge.id === id);
    if (edge) edge.label = label;
  }
  incoming(nodeId: string) {
    const ids = new Set(
      this.edges
        .filter((edge) => edge.target === nodeId)
        .map((edge) => edge.source),
    );
    return this.nodes.filter((node) => ids.has(node.id));
  }
  deleteNode(nodeId: string) {
    this.deleteNodes([nodeId]);
  }
  deleteNodes(ids = this.selectedNodes.map((node) => node.id)) {
    const deleting = new Set(
      ids.filter(
        (id) => !this.nodes.find((node) => node.id === id)?.data.locked,
      ),
    );
    for (const node of this.nodes)
      if (node.parentId && deleting.has(node.parentId) && !node.data.locked)
        deleting.add(node.id);
    if (!deleting.size) return;
    this.checkpoint();
    const affectedEdges = this.edges.filter(
      (edge) => deleting.has(edge.source) || deleting.has(edge.target),
    );
    const removedNodes = clone(
      this.nodes.filter((node) => deleting.has(node.id)),
    );
    const absolutePositions = Object.fromEntries(
      this.nodes
        .filter((node) => deleting.has(node.id))
        .map((node) => [node.id, this.absolutePosition(node)]),
    );
    this.trash.unshift({
      id: newId(),
      nodes: removedNodes,
      absolutePositions,
      edges: clone(affectedEdges),
      deletedAt: Date.now(),
    });
    this.trash = this.trash.slice(0, 30);
    for (const node of this.nodes)
      if (
        node.parentId &&
        deleting.has(node.parentId) &&
        !deleting.has(node.id)
      ) {
        node.position = this.absolutePosition(node);
        node.parentId = undefined;
      }
    this.nodes = this.nodes.filter((node) => !deleting.has(node.id));
    this.edges = this.edges.filter(
      (edge) => !deleting.has(edge.source) && !deleting.has(edge.target),
    );
    this.selectedNodeId = null;
  }
  restoreTrash(id: string) {
    const entry = this.trash.find((item) => item.id === id);
    if (!entry) return;
    this.checkpoint();
    const existing = new Set(this.nodes.map((node) => node.id));
    const available = new Set([
      ...existing,
      ...entry.nodes.map((node) => node.id),
    ]);
    this.nodes.push(
      ...clone(entry.nodes.filter((node) => !existing.has(node.id))).map(
        (node) => ({
          ...node,
          selected: false,
          ...(node.parentId && !available.has(node.parentId)
            ? {
                parentId: undefined,
                position: entry.absolutePositions?.[node.id] || node.position,
              }
            : {}),
        }),
      ),
    );
    this.nodes.sort((a, b) => Number(!!a.parentId) - Number(!!b.parentId));
    this.edges.push(
      ...clone(
        entry.edges.filter(
          (edge) =>
            !this.edges.some((current) => current.id === edge.id) &&
            available.has(edge.source) &&
            available.has(edge.target),
        ),
      ),
    );
    this.trash = this.trash.filter((item) => item.id !== id);
  }
  emptyTrash() {
    this.trash = [];
    this.revision++;
  }
  copySelection() {
    const ids = new Set(this.selectedNodes.map((node) => node.id));
    this.nodes
      .filter((node) => node.parentId && ids.has(node.parentId))
      .forEach((node) => ids.add(node.id));
    this.clipboard = {
      name: this.name,
      nodes: clone(this.nodes.filter((node) => ids.has(node.id))).map(
        (node) => ({
          ...node,
          ...(!node.parentId || !ids.has(node.parentId)
            ? { position: this.absolutePosition(node), parentId: undefined }
            : {}),
        }),
      ),
      edges: clone(
        this.edges.filter(
          (edge) => ids.has(edge.source) && ids.has(edge.target),
        ),
      ),
    };
    this.pasteCount = 0;
  }
  paste(position?: XYPosition) {
    if (!this.clipboard?.nodes.length) return [];
    this.pasteCount++;
    return this.insert(this.clipboard, position, this.pasteCount * 40);
  }
  duplicate(ids?: string[]) {
    if (ids) {
      this.nodes.forEach((node) => {
        node.selected = ids.includes(node.id);
      });
    }
    this.copySelection();
    return this.paste();
  }
  insert(snapshot: Snapshot, position?: XYPosition, offset = 40) {
    this.checkpoint();
    this.selectNode(null);
    const mapping = new Map(snapshot.nodes.map((node) => [node.id, newId()]));
    const roots = snapshot.nodes.filter((node) => !node.parentId);
    const minX = Math.min(...roots.map((node) => node.position.x)),
      minY = Math.min(...roots.map((node) => node.position.y));
    const nodes = clone(snapshot.nodes).map((node) => ({
      ...node,
      id: mapping.get(node.id)!,
      selected: true,
      position: node.parentId
        ? node.position
        : {
            x: node.position.x + (position ? position.x - minX : offset),
            y: node.position.y + (position ? position.y - minY : offset),
          },
      parentId: node.parentId ? mapping.get(node.parentId) : undefined,
      data: {
        ...node.data,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        sequence: node.data.sequence?.map((id) => mapping.get(id) || id),
      },
    }));
    this.nodes.push(...nodes);
    this.edges.push(
      ...clone(snapshot.edges).map((edge) => ({
        ...edge,
        id: newId(),
        source: mapping.get(edge.source)!,
        target: mapping.get(edge.target)!,
      })),
    );
    this.selectedNodeId = nodes[0]?.id || null;
    return nodes.map((node) => node.id);
  }
  groupSelected(type: "group" | "asset-group" = "group") {
    const selected = this.selectedNodes.filter(
      (node) => !node.parentId && !node.data.locked,
    );
    if (!selected.length) return "";
    this.checkpoint();
    const x = Math.min(...selected.map((node) => node.position.x)) - 32;
    const y = Math.min(...selected.map((node) => node.position.y)) - 64;
    const right = Math.max(
      ...selected.map(
        (node) => node.position.x + (node.measured?.width || 340),
      ),
    );
    const bottom = Math.max(
      ...selected.map(
        (node) => node.position.y + (node.measured?.height || 330),
      ),
    );
    const group = this.createNode(type, { x, y });
    group.style = { width: right - x + 32, height: bottom - y + 32 };
    selected.forEach((node) => {
      node.parentId = group.id;
      node.position = { x: node.position.x - x, y: node.position.y - y };
      node.selected = false;
    });
    group.selected = true;
    this.nodes.unshift(group);
    this.selectedNodeId = group.id;
    return group.id;
  }
  ungroup(ids = this.selectedNodes.map((node) => node.id)) {
    const groups = this.nodes.filter(
      (node) =>
        ids.includes(node.id) && isGroup(node.type) && !node.data.locked,
    );
    if (!groups.length) return;
    this.checkpoint();
    const groupIds = new Set(groups.map((node) => node.id));
    this.nodes.forEach((node) => {
      if (node.parentId && groupIds.has(node.parentId)) {
        node.position = this.absolutePosition(node);
        node.parentId = undefined;
        node.selected = true;
      }
    });
    this.nodes = this.nodes.filter((node) => !groupIds.has(node.id));
    this.selectedNodeId = this.selectedNodes[0]?.id || null;
  }
  finishDrag(ids: string[]) {
    for (const id of ids) {
      const node = this.nodes.find((node) => node.id === id);
      if (!node || isGroup(node.type) || node.data.locked) continue;
      const abs = this.absolutePosition(node);
      const group = this.nodes.find((candidate) => {
        if (
          !isGroup(candidate.type) ||
          candidate.data.locked ||
          candidate.selected
        )
          return false;
        const point = candidate.position;
        return (
          abs.x + 100 > point.x &&
          abs.x + 100 < point.x + Number(candidate.style?.width || 820) &&
          abs.y + 80 > point.y + 40 &&
          abs.y + 80 < point.y + Number(candidate.style?.height || 500)
        );
      });
      if (group?.id !== node.parentId) {
        node.parentId = group?.id;
        node.position = group
          ? { x: abs.x - group.position.x, y: abs.y - group.position.y }
          : abs;
      }
    }
    this.nodes.sort((a, b) => Number(!!a.parentId) - Number(!!b.parentId));
    this.revision++;
  }
  align(
    direction: "left" | "right" | "top" | "bottom" | "horizontal" | "vertical",
  ) {
    const nodes = this.selectedNodes.filter((node) => !node.data.locked);
    if (
      nodes.length < 2 ||
      new Set(nodes.map((node) => node.parentId)).size > 1
    )
      return;
    this.checkpoint();
    const minX = Math.min(...nodes.map((node) => node.position.x));
    const minY = Math.min(...nodes.map((node) => node.position.y));
    const maxX = Math.max(
      ...nodes.map((node) => node.position.x + (node.measured?.width || 340)),
    );
    const maxY = Math.max(
      ...nodes.map((node) => node.position.y + (node.measured?.height || 300)),
    );
    if (direction === "horizontal" || direction === "vertical") {
      const horizontal = direction === "horizontal";
      const axis = horizontal ? "x" : "y";
      const sorted = [...nodes].sort(
        (a, b) => a.position[axis] - b.position[axis],
      );
      const size = (node: CustomNode) =>
        horizontal ? node.measured?.width || 340 : node.measured?.height || 300;
      const total = sorted.reduce((sum, node) => sum + size(node), 0);
      const gap = Math.max(
        32,
        ((horizontal ? maxX - minX : maxY - minY) - total) / (nodes.length - 1),
      );
      let cursor = horizontal ? minX : minY;
      sorted.forEach((node) => {
        node.position[axis] = cursor;
        cursor += size(node) + gap;
      });
      return;
    }
    nodes.forEach((node) => {
      if (direction === "left") node.position.x = minX;
      if (direction === "top") node.position.y = minY;
      if (direction === "right")
        node.position.x = maxX - (node.measured?.width || 340);
      if (direction === "bottom")
        node.position.y = maxY - (node.measured?.height || 300);
    });
  }
  arrange(selectedOnly = false) {
    const selected = this.selectedNodes;
    const nodes = this.nodes.filter(
      (node) =>
        !node.parentId &&
        !node.data.locked &&
        (!selectedOnly || selected.includes(node)),
    );
    if (!nodes.length) return;
    this.checkpoint();
    // Kahn 分层：保留连线拓扑，孤立节点按网格排列。
    const ids = new Set(nodes.map((node) => node.id));
    const ranks = new Map<string, number>();
    const incoming = new Map(
      nodes.map((node) => [
        node.id,
        this.edges.filter(
          (edge) => edge.target === node.id && ids.has(edge.source),
        ).length,
      ]),
    );
    const queue = nodes
      .filter((node) => incoming.get(node.id) === 0)
      .map((node) => node.id);
    queue.forEach((id) => ranks.set(id, 0));
    while (queue.length) {
      const source = queue.shift()!;
      for (const edge of this.edges.filter(
        (edge) => edge.source === source && ids.has(edge.target),
      )) {
        ranks.set(
          edge.target,
          Math.max(ranks.get(edge.target) || 0, (ranks.get(source) || 0) + 1),
        );
        incoming.set(edge.target, incoming.get(edge.target)! - 1);
        if (!incoming.get(edge.target)) queue.push(edge.target);
      }
    }
    const columns = new Map<number, CustomNode[]>();
    nodes.forEach((node) => {
      const rank = ranks.get(node.id) || 0;
      columns.set(rank, [...(columns.get(rank) || []), node]);
    });
    let x = 80;
    [...columns.entries()]
      .sort(([a], [b]) => a - b)
      .forEach(([, column]) => {
        let y = 80;
        let width = 340;
        column.forEach((node) => {
          node.position = { x, y };
          y +=
            (node.measured?.height || Number(node.style?.height) || 330) + 100;
          width = Math.max(
            width,
            node.measured?.width || Number(node.style?.width) || 340,
          );
        });
        x += width + 160;
      });
  }
  moveSelected(dx: number, dy: number) {
    if (!this.selectedNodes.length) return;
    this.checkpoint("nudge");
    this.selectedNodes
      .filter(
        (node) =>
          !node.data.locked &&
          !this.selectedNodes.some((parent) => parent.id === node.parentId),
      )
      .forEach((node) => {
        node.position.x += dx;
        node.position.y += dy;
      });
  }
  clearCanvas() {
    this.deleteNodes(this.nodes.map((node) => node.id));
  }
  setViewport(viewport: Viewport) {
    this.viewport = viewport;
    this.revision++;
  }
  async importFiles(
    files: File[],
    position: XYPosition,
    replaceNodeId?: string,
  ) {
    const supported = files.filter(
      (file) =>
        /^(image|video|audio)\//.test(file.type) ||
        /\.(txt|md)$/i.test(file.name),
    );
    if (!supported.length)
      throw new Error("请选择图片、视频、音频、TXT 或 Markdown 文件");
    if (supported.some((file) => file.size > 50 * 1024 * 1024))
      throw new Error("单个素材上限 50 MB，请先压缩较大的文件");
    const entries = await Promise.all(
      supported.map(async (file) => {
        const type: "image" | "video" | "audio" | "text" = file.type.startsWith(
          "image/",
        )
          ? "image"
          : file.type.startsWith("video/")
            ? "video"
            : file.type.startsWith("audio/")
              ? "audio"
              : "text";
        return {
          file,
          type,
          url: type === "text" ? await file.text() : await readFile(file),
        };
      }),
    );
    runInAction(() => {
      this.checkpoint();
      const replacement = replaceNodeId
        ? this.nodes.find((node) => node.id === replaceNodeId)
        : undefined;
      entries.forEach(({ file, type, url }, index) => {
        if (type === "text") {
          this.nodes.push(
            this.createNode(
              "text",
              { x: position.x + index * 380, y: position.y },
              { label: file.name, customText: url },
            ),
          );
          return;
        }
        const key =
          type === "video"
            ? "videoUrl"
            : type === "audio"
              ? "audioUrl"
              : "imageUrl";
        const version: MediaVersion = {
          id: newId(),
          url,
          name: file.name,
          createdAt: Date.now(),
        };
        if (replacement && index === 0) {
          if (replacement.data.locked) throw new Error("请先解锁节点");
          const expectedType =
            replacement.type === "video"
              ? "video"
              : replacement.type === "audio"
                ? "audio"
                : "image";
          if (type !== expectedType)
            throw new Error(
              `此节点只接受${getNodeMeta(expectedType).label}素材`,
            );
          replacement.data = {
            ...replacement.data,
            [key]: url,
            fileName: file.name,
            status: "completed",
            versions: [...(replacement.data.versions || []), version],
            updatedAt: Date.now(),
          };
        } else
          this.nodes.push(
            this.createNode(
              type,
              { x: position.x + index * 380, y: position.y },
              {
                [key]: url,
                label: file.name.replace(/\.[^.]+$/, ""),
                fileName: file.name,
                status: "completed",
                versions: [version],
              },
            ),
          );
        this.materials.unshift({
          id: newId(),
          type,
          name: file.name,
          url,
          createdAt: Date.now(),
        });
      });
    });
    return supported.length;
  }
  addMaterial(id: string, position: XYPosition) {
    const material = this.materials.find((item) => item.id === id);
    if (!material) return "";
    return this.addNode(material.type, position, {
      label: material.name,
      fileName: material.name,
      [material.type === "image"
        ? "imageUrl"
        : material.type === "video"
          ? "videoUrl"
          : "audioUrl"]: material.url,
      status: "completed",
    });
  }
  removeMaterial(id: string) {
    this.materials = this.materials.filter((item) => item.id !== id);
    this.revision++;
  }
  addDerived(
    sourceId: string,
    type: NodeType,
    data: Partial<CustomNodeData>,
    offset = 0,
  ) {
    const source = this.nodes.find((node) => node.id === sourceId);
    if (!source) return "";
    const position = this.absolutePosition(source);
    const id = this.addNode(
      type,
      {
        x: position.x + (source.measured?.width || 340) + 120,
        y: position.y + offset,
      },
      data,
    );
    this.edges.push({
      id: newId(),
      source: sourceId,
      target: id,
      type: "smoothstep",
    });
    return id;
  }
  saveVersion(label = "手动快照") {
    this.versions.unshift({
      id: newId(),
      label,
      createdAt: Date.now(),
      state: this.snapshot,
    });
    this.versions = this.versions.slice(0, 15);
    this.revision++;
  }
  restoreVersion(id: string) {
    const version = this.versions.find((item) => item.id === id);
    if (!version) return;
    this.checkpoint();
    this.applySnapshot(version.state);
  }
  async loadFromStorage() {
    if (this.loadPromise) return this.loadPromise;
    this.loadPromise = this.loadWorkspace();
    return this.loadPromise;
  }
  private async loadWorkspace() {
    try {
      const saved = await readDocument<Workspace>("workspace");
      runInAction(() => {
        if (saved?.projects?.length) {
          this.projects = saved.projects;
          this.materials = saved.materials || [];
          const project =
            saved.projects.find((item) => item.id === saved.activeId) ||
            saved.projects[0];
          this.activate(project);
        } else {
          const legacy = localStorage.getItem("ai-canvas-state");
          if (legacy)
            this.applySnapshot(this.validateImport(JSON.parse(legacy)));
        }
      });
    } catch (error) {
      runInAction(() => {
        this.loadFailed = true;
        this.projects = [];
        this.materials = [];
        this.saveError =
          error instanceof Error ? error.message : "本地数据读取失败";
      });
    } finally {
      runInAction(() => {
        this.isReady = true;
      });
    }
  }
  private syncProject() {
    const project: LocalProject = {
      id: this.projectId,
      name: this.name || "未命名画布",
      updatedAt: Date.now(),
      state: this.snapshot,
      viewport: clone(this.viewport),
      trash: clone(this.trash),
      versions: clone(this.versions),
    };
    const index = this.projects.findIndex((item) => item.id === project.id);
    if (index === -1) this.projects.unshift(project);
    else this.projects[index] = project;
  }
  async saveToStorage() {
    if (!this.isReady) return;
    if (this.loadFailed)
      throw new Error(
        "本地数据未能安全读取，已停止覆盖保存；请先导出当前画布，再刷新重试",
      );
    this.syncProject();
    this.isSaving = true;
    this.saveError = null;
    const revision = this.revision;
    try {
      await writeDocument(
        "workspace",
        clone({
          activeId: this.projectId,
          projects: this.projects,
          materials: this.materials,
        }),
      );
      runInAction(() => {
        this.lastSaved = Date.now();
        this.savedRevision = revision;
      });
    } catch (error) {
      runInAction(() => {
        this.saveError =
          error instanceof Error ? error.message : "本地保存失败";
      });
      throw error;
    } finally {
      runInAction(() => {
        this.isSaving = false;
      });
    }
  }
  private activate(project: LocalProject) {
    this.projectId = project.id;
    this.applySnapshot(project.state);
    this.viewport = project.viewport;
    this.trash = project.trash || [];
    this.versions = project.versions || [];
    this.past = [];
    this.future = [];
    this.revision++;
    this.viewportRevision++;
  }
  newProject() {
    this.syncProject();
    this.activate({
      id: newId(),
      name: "未命名画布",
      updatedAt: Date.now(),
      state: { name: "未命名画布", nodes: [], edges: [] },
      viewport: { x: 0, y: 0, zoom: 1 },
      trash: [],
      versions: [],
    });
  }
  switchProject(id: string) {
    this.syncProject();
    const project = this.projects.find((item) => item.id === id);
    if (project) this.activate(project);
  }
  deleteProject(id: string) {
    this.projects = this.projects.filter((project) => project.id !== id);
    if (id === this.projectId) {
      if (this.projects.length) this.activate(this.projects[0]);
      else
        this.activate({
          id: newId(),
          name: "未命名画布",
          updatedAt: Date.now(),
          state: { name: "未命名画布", nodes: [], edges: [] },
          viewport: { x: 0, y: 0, zoom: 1 },
          trash: [],
          versions: [],
        });
    }
    this.revision++;
  }
  validateImport(value: unknown): Snapshot {
    if (!value || typeof value !== "object")
      throw new Error("画布文件格式不正确");
    const state = value as Record<string, unknown>;
    if (
      !Array.isArray(state.nodes) ||
      !Array.isArray(state.edges) ||
      state.nodes.length > 2000
    )
      throw new Error("文件需包含 nodes、edges，且节点不超过 2000 个");
    const ids = new Set<string>();
    const nodes: CustomNode[] = state.nodes.map((raw: CustomNode) => {
      if (
        !raw ||
        typeof raw.id !== "string" ||
        ids.has(raw.id) ||
        !validType(raw.type) ||
        !finite(raw.position?.x) ||
        !finite(raw.position?.y) ||
        !raw.data ||
        typeof raw.data.label !== "string"
      )
        throw new Error("节点类型、位置、名称或 ID 不合法");
      ids.add(raw.id);
      const data = { ...defaultData(raw.type), ...raw.data, type: raw.type };
      data.imageUrl = safeMedia(data.imageUrl);
      data.videoUrl = safeMedia(data.videoUrl);
      data.audioUrl = safeMedia(data.audioUrl);
      data.versions = Array.isArray(data.versions)
        ? data.versions
            .filter((item) => item && safeMedia(item.url))
            .map((item) => ({
              id: String(item.id || newId()),
              url: item.url,
              name: String(item.name || "素材"),
              createdAt: finite(item.createdAt) ? item.createdAt : Date.now(),
            }))
        : [];
      data.shots = Array.isArray(data.shots)
        ? data.shots
            .slice(0, 500)
            .filter((item) => item && typeof item === "object")
            .map((item) => ({
              id: String(item.id || newId()),
              title: String(item.title || ""),
              description: String(item.description || ""),
              dialogue: String(item.dialogue || ""),
              camera: String(item.camera || "中景"),
              duration: finite(item.duration)
                ? Math.max(0.1, Math.min(3600, item.duration))
                : 5,
            }))
        : [];
      data.sequence = Array.isArray(data.sequence)
        ? data.sequence.filter((id) => typeof id === "string")
        : [];
      return {
        id: raw.id,
        type: raw.type,
        position: { x: raw.position.x, y: raw.position.y },
        data,
        parentId: typeof raw.parentId === "string" ? raw.parentId : undefined,
        draggable: !data.locked,
        connectable: !data.locked,
        ...(!isGroup(raw.type)
          ? {
              style: {
                width: Math.max(
                  raw.type === "storyboard" ? 600 : 300,
                  Math.min(
                    2000,
                    Number(raw.style?.width) ||
                      (raw.type === "storyboard" ? 680 : 340),
                  ),
                ),
              },
            }
          : {}),
        ...(isGroup(raw.type)
          ? {
              zIndex: -1,
              style: {
                width: Math.max(
                  380,
                  Math.min(10000, Number(raw.style?.width) || 820),
                ),
                height: Math.max(
                  200,
                  Math.min(10000, Number(raw.style?.height) || 500),
                ),
              },
            }
          : {}),
      };
    });
    for (const node of nodes) {
      if (
        node.parentId &&
        (!nodes.some(
          (parent) => parent.id === node.parentId && isGroup(parent.type),
        ) ||
          isGroup(node.type))
      )
        node.parentId = undefined;
    }
    nodes.sort((a, b) => Number(!!a.parentId) - Number(!!b.parentId));
    const edgeIds = new Set<string>();
    const edges: CustomEdge[] = state.edges
      .filter(
        (edge: CustomEdge) =>
          edge &&
          ids.has(edge.source) &&
          ids.has(edge.target) &&
          edge.source !== edge.target,
      )
      .map((edge: CustomEdge) => {
        const id =
          typeof edge.id === "string" && !edgeIds.has(edge.id)
            ? edge.id
            : newId();
        edgeIds.add(id);
        return {
          id,
          source: edge.source,
          target: edge.target,
          type: "smoothstep",
          label: typeof edge.label === "string" ? edge.label : undefined,
        };
      });
    return {
      nodes,
      edges,
      name: typeof state.name === "string" ? state.name : "导入的画布",
    };
  }
  importCanvas(value: unknown, replace = false, position?: XYPosition) {
    const snapshot = this.validateImport(value);
    if (replace) {
      this.saveVersion("导入前自动快照");
      this.checkpoint();
      this.applySnapshot(snapshot);
      return this.nodes.map((node) => node.id);
    }
    return this.insert(snapshot, position);
  }
  exportCanvas(selectedOnly = false) {
    const ids = new Set(this.selectedNodes.map((node) => node.id));
    this.nodes
      .filter((node) => node.parentId && ids.has(node.parentId))
      .forEach((node) => ids.add(node.id));
    return {
      version: 2,
      name: this.name,
      nodes: clone(
        this.nodes
          .filter((node) => !selectedOnly || ids.has(node.id))
          .map((node) => ({
            ...node,
            ...(selectedOnly && node.parentId && !ids.has(node.parentId)
              ? { parentId: undefined, position: this.absolutePosition(node) }
              : {}),
          })),
      ),
      edges: clone(
        this.edges.filter(
          (edge) =>
            !selectedOnly || (ids.has(edge.source) && ids.has(edge.target)),
        ),
      ),
      viewport: clone(this.viewport),
      exportedAt: new Date().toISOString(),
    };
  }
}
export const canvasStore = new CanvasStore();

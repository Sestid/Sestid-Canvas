import "fake-indexeddb/auto";
import { describe, it, expect, beforeEach } from "vitest";
import { CanvasStore } from "../canvasStore";
import { defaultData } from "@/lib/catalog";
import sample from "../../../docs/examples/story-workspace.json";
import { readDocument, writeDocument } from "@/lib/storage";

let store: CanvasStore;
beforeEach(() => {
  store = new CanvasStore();
});
const add = (x = 0, y = 0) => store.addNode("text", { x, y });
describe("画布操作与恢复", () => {
  it("创建、编辑、删除及连线均可撤销重做，编辑合并为一个历史步骤", () => {
    const first = add();
    store.updateNode(first, { customText: "a" });
    store.updateNode(first, { customText: "ab" });
    store.undo();
    expect(store.nodes[0].data.customText).toBeUndefined();
    store.redo();
    expect(store.nodes[0].data.customText).toBe("ab");
    const second = add(400);
    store.onConnect({
      source: first,
      target: second,
      sourceHandle: null,
      targetHandle: null,
    });
    store.deleteNode(first);
    expect(store.nodes).toHaveLength(1);
    expect(store.edges).toHaveLength(0);
    store.undo();
    expect(store.nodes).toHaveLength(2);
    expect(store.edges).toHaveLength(1);
    store.redo();
    expect(store.nodes).toHaveLength(1);
    store.undo();
    store.updateNode(first, { customText: "new branch" });
    expect(store.canRedo).toBe(false);
  });
  it("阻止自连、重复连线与间接循环", () => {
    const a = add(),
      b = add(400),
      c = add(800);
    const connect = (source: string, target: string) =>
      store.onConnect({
        source,
        target,
        sourceHandle: null,
        targetHandle: null,
      });
    expect(connect(a, a)).toBe(false);
    expect(connect(a, b)).toBe(true);
    expect(connect(a, b)).toBe(false);
    expect(connect(b, c)).toBe(true);
    expect(connect(c, a)).toBe(false);
    expect(store.edges).toHaveLength(2);
  });
  it("复制组与成员时映射父子关系及内部连线，解组保持绝对坐标", () => {
    const a = add(100, 200),
      b = add(600, 500);
    store.onConnect({
      source: a,
      target: b,
      sourceHandle: null,
      targetHandle: null,
    });
    store.selectAll();
    const groupId = store.groupSelected();
    expect(store.nodes.find((node) => node.id === a)?.parentId).toBe(groupId);
    expect(
      store.absolutePosition(store.nodes.find((node) => node.id === a)!),
    ).toEqual({ x: 100, y: 200 });
    store.copySelection();
    const copies = store.paste();
    expect(copies).toHaveLength(3);
    expect(store.edges).toHaveLength(2);
    const copiedGroup = store.nodes.find(
      (node) => copies.includes(node.id) && node.type === "group",
    )!;
    const copiedChildren = store.nodes.filter(
      (node) => node.parentId === copiedGroup.id,
    );
    expect(copiedChildren).toHaveLength(2);
    const before = copiedChildren.map((node) => store.absolutePosition(node));
    store.ungroup([copiedGroup.id]);
    expect(copiedChildren.map((node) => node.position)).toEqual(before);
    expect(copiedChildren.every((node) => !node.parentId)).toBe(true);
  });
  it("删除分组后回收站可恢复节点及连线，重复恢复不会产生重号", () => {
    const a = add(),
      b = add(500);
    store.onConnect({
      source: a,
      target: b,
      sourceHandle: null,
      targetHandle: null,
    });
    store.selectAll();
    const group = store.groupSelected();
    store.deleteNode(group);
    expect(store.nodes).toHaveLength(0);
    const entry = store.trash[0].id;
    store.restoreTrash(entry);
    expect(store.nodes).toHaveLength(3);
    expect(store.edges).toHaveLength(1);
    expect(store.nodes.filter((node) => node.parentId === group)).toHaveLength(
      2,
    );
    store.restoreTrash(entry);
    expect(store.nodes).toHaveLength(3);
  });
  it("锁定节点不接受内容编辑、删除和移动，解锁后可继续编辑", () => {
    const id = add(100, 200);
    store.updateNode(id, { locked: true });
    store.updateNode(id, { customText: "blocked" });
    store.moveSelected(20, 20);
    store.deleteNode(id);
    expect(store.nodes).toHaveLength(1);
    expect(store.nodes[0].data.customText).toBeUndefined();
    expect(store.nodes[0].position).toEqual({ x: 100, y: 200 });
    store.updateNode(id, { locked: false });
    store.updateNode(id, { customText: "accepted" });
    expect(store.nodes[0].data.customText).toBe("accepted");
  });
  it("整理有向图后，来源节点位于下游节点左侧", () => {
    const a = add(900, 300),
      b = add(30, 20),
      c = add(600, 10);
    store.onConnect({
      source: a,
      target: b,
      sourceHandle: null,
      targetHandle: null,
    });
    store.onConnect({
      source: b,
      target: c,
      sourceHandle: null,
      targetHandle: null,
    });
    store.arrange();
    const x = (id: string) =>
      store.nodes.find((node) => node.id === id)!.position.x;
    expect(x(a)).toBeLessThan(x(b));
    expect(x(b)).toBeLessThan(x(c));
  });
});
describe("数据导入与本地项目", () => {
  it("README 中的示例画布可以完整导入，内嵌图片不依赖外部素材", () => {
    store.importCanvas(sample, true);
    expect(store.nodes).toHaveLength(5);
    expect(store.edges).toHaveLength(5);
    expect(
      store.nodes.find((node) => node.type === "storyboard")?.data.shots,
    ).toHaveLength(3);
    expect(
      store.nodes.find((node) => node.type === "image")?.data.imageUrl,
    ).toMatch(/^data:image\//);
  });

  it("本地数据损坏时保留原存储，阻止自动保存覆盖", async () => {
    const damaged = {
      activeId: "broken",
      projects: [{ id: "broken" }],
      materials: [],
    };
    await writeDocument("workspace", damaged);
    const damagedStore = new CanvasStore();
    await damagedStore.loadFromStorage();
    expect(damagedStore.saveError).toBeTruthy();
    await expect(damagedStore.saveToStorage()).rejects.toThrow("停止覆盖保存");
    expect(await readDocument("workspace")).toEqual(damaged);
    await writeDocument("workspace", {
      activeId: "",
      projects: [],
      materials: [],
    });
  });

  it("拒绝重复 ID、无效节点和非法坐标；丢弃危险媒体地址", () => {
    const node = {
      id: "node-1",
      type: "image",
      position: { x: 0, y: 0 },
      data: { ...defaultData("image"), imageUrl: "javascript:alert(1)" },
    };
    expect(() =>
      store.validateImport({ nodes: [node, node], edges: [] }),
    ).toThrow();
    expect(() =>
      store.validateImport({
        nodes: [{ ...node, position: { x: NaN, y: 0 } }],
        edges: [],
      }),
    ).toThrow();
    expect(() =>
      store.validateImport({
        nodes: [{ ...node, type: "unknown" }],
        edges: [],
      }),
    ).toThrow();
    expect(
      store.validateImport({ nodes: [node], edges: [] }).nodes[0].data.imageUrl,
    ).toBeUndefined();
  });
  it("导入时重新分配 ID，仅导入内部合法连线", () => {
    const a = add(),
      b = add(500);
    store.onConnect({
      source: a,
      target: b,
      sourceHandle: null,
      targetHandle: null,
    });
    const data = store.exportCanvas();
    const importedIds = store.importCanvas(data, false, { x: 1000, y: 1000 });
    expect(importedIds.every((id) => id !== a && id !== b)).toBe(true);
    expect(new Set(store.nodes.map((node) => node.id)).size).toBe(4);
    expect(store.edges).toHaveLength(2);
  });
  it("单独导出组内成员时使用绝对坐标，不保留悬空父节点", () => {
    const id = add(340, 220);
    store.selectAll();
    store.groupSelected();
    store.selectNode(id);
    const data = store.exportCanvas(true);
    expect(data.nodes).toHaveLength(1);
    expect(data.nodes[0].parentId).toBeUndefined();
    expect(data.nodes[0].position).toEqual({ x: 340, y: 220 });
    const ids = store.importCanvas(data, false, { x: 800, y: 600 });
    expect(store.nodes.find((node) => node.id === ids[0])?.position).toEqual({
      x: 800,
      y: 600,
    });
  });
  it("项目切换保持各自节点、名称和视图，IndexedDB 可恢复媒体与快照", async () => {
    store.isReady = true;
    const originalProjectId = store.projectId;
    const id = store.addNode(
      "image",
      { x: 20, y: 30 },
      { imageUrl: "data:image/png;base64,AAAA" },
    );
    store.rename("项目甲");
    store.saveVersion("保存点");
    store.setViewport({ x: 12, y: 34, zoom: 0.8 });
    store.newProject();
    store.rename("项目乙");
    add(400);
    store.switchProject(originalProjectId);
    expect(store.name).toBe("项目甲");
    expect(store.nodes[0].id).toBe(id);
    expect(store.viewport.zoom).toBe(0.8);
    await store.saveToStorage();
    const restored = new CanvasStore();
    await restored.loadFromStorage();
    expect(restored.name).toBe("项目甲");
    expect(restored.nodes[0].data.imageUrl).toBe("data:image/png;base64,AAAA");
    expect(restored.versions).toHaveLength(1);
    expect(restored.projects).toHaveLength(2);
    expect(restored.isReady).toBe(true);
  });
});

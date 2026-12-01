import type { NodeType, CustomNode, CustomEdge } from "@/types/nodes";
import { defaultData, newId } from "./catalog";
export const TEMPLATES = [
  {
    id: "story",
    title: "从故事到分镜",
    category: "叙事创作",
    description: "串起灵感、剧本、角色与分镜，让故事逐步成形。",
    color: "#ad9ce5",
    types: ["text", "script", "role", "scene", "storyboard"],
  },
  {
    id: "product",
    title: "产品视觉工作流",
    category: "品牌创作",
    description: "从产品设定到多角度画面，集中管理创作参考。",
    color: "#91bdb2",
    types: ["text", "prop", "image", "image", "video"],
  },
  {
    id: "film",
    title: "短片制作台",
    category: "视频创作",
    description: "组织剧本、画面、旁白与镜头序列。",
    color: "#d5ac8b",
    types: ["script", "storyboard", "image", "video", "audio", "video-merge"],
  },
  {
    id: "character",
    title: "角色设定集",
    category: "资产创作",
    description: "角色、场景、道具和三视图流程，一处整理。",
    color: "#dba9bd",
    types: ["role", "scene", "prop", "tool"],
  },
] as const;
export function createTemplate(id: string) {
  const template = TEMPLATES.find((item) => item.id === id)!;
  const nodes: CustomNode[] = template.types.map((type, index) => ({
    id: newId(),
    type: type as NodeType,
    position: {
      x: 80 + Math.floor(index / 2) * 520,
      y: 80 + (index % 2) * 620,
    },
    data: {
      ...defaultData(type as NodeType),
      ...(type === "text"
        ? {
            label: "创作灵感",
            customText:
              "在这里写下故事的起点。\n\n想传达什么？主角是谁？故事发生在哪里？",
          }
        : {}),
      ...(type === "script"
        ? {
            label: "故事剧本",
            customText:
              "第一场 · 清晨\n\n场景：请写下故事发生的地点。\n角色：请描述你的主角。\n\n行动：从一个小小的变化开始……",
          }
        : {}),
      ...(type === "role"
        ? {
            label: "主角设定",
            prompt: "人物身份、外貌、性格、服装，以及独特的记忆点。",
          }
        : {}),
      ...(type === "scene"
        ? { label: "场景设定", prompt: "空间、时间、天气、光线与氛围。" }
        : {}),
      ...(type === "prop"
        ? {
            label: "核心道具",
            prompt: "材质、形状、颜色，以及它在故事中的意义。",
          }
        : {}),
    },
  }));
  const edges: CustomEdge[] = nodes
    .slice(1)
    .map((node, index) => ({
      id: newId(),
      source: nodes[index].id,
      target: node.id,
      type: "smoothstep",
    }));
  return { name: template.title, nodes, edges };
}

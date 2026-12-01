import {
  Type,
  Image,
  Video,
  Mic,
  FileText,
  Wrench,
  Mountain,
  UserRound,
  Box,
  Clapperboard,
  ListVideo,
  Boxes,
  Folder,
  Cuboid,
} from "lucide-react";
import type { NodeType, CustomNodeData } from "@/types/nodes";

export const NODE_CATALOG = [
  {
    type: "text",
    label: "文本",
    icon: Type,
    color: "#a5b4fc",
    description: "记录灵感，自由写作与段落拆分",
  },
  {
    type: "image",
    label: "图片",
    icon: Image,
    color: "#c4a5f5",
    description: "参考图、裁剪、标注与图片处理",
  },
  {
    type: "video",
    label: "视频",
    icon: Video,
    color: "#f3ac83",
    description: "视频预览、截帧与片段设置",
  },
  {
    type: "audio",
    label: "音频",
    icon: Mic,
    color: "#88d2b2",
    description: "配音台词、播放与音频裁剪",
  },
  {
    type: "script",
    label: "剧本",
    icon: FileText,
    color: "#9aaff5",
    description: "剧本编辑、拆段与分镜编排",
  },
  {
    type: "scene",
    label: "场景",
    icon: Mountain,
    color: "#9ecfae",
    description: "场景设定与参考图片",
  },
  {
    type: "role",
    label: "角色",
    icon: UserRound,
    color: "#e9a9c6",
    description: "角色设定、参考图与音色参数",
  },
  {
    type: "prop",
    label: "道具",
    icon: Box,
    color: "#d5bf91",
    description: "道具设定与参考图片",
  },
  {
    type: "storyboard",
    label: "分镜表",
    icon: Clapperboard,
    color: "#a6b9ed",
    description: "镜头、景别、对白与时长管理",
  },
  {
    type: "video-merge",
    label: "视频编排",
    icon: ListVideo,
    color: "#e4ba96",
    description: "视频排序、连续预览与清单导出",
  },
  {
    type: "3d-scene",
    label: "空间预演",
    icon: Cuboid,
    color: "#8acfd5",
    description: "机位、焦距与空间构图预演",
  },
  {
    type: "tool",
    label: "工具箱",
    icon: Wrench,
    color: "#c7c58d",
    description: "三视图、网格、运镜等流程预设",
  },
  {
    type: "asset-group",
    label: "资产组",
    icon: Boxes,
    color: "#c0a0dd",
    description: "集中组织场景、角色和道具",
  },
  {
    type: "group",
    label: "分组",
    icon: Folder,
    color: "#a5adbf",
    description: "组织节点，整体移动与调整大小",
  },
] as const;
export const getNodeMeta = (type?: string) =>
  NODE_CATALOG.find((item) => item.type === type) || NODE_CATALOG[0];
export const isGroup = (type?: string) =>
  type === "group" || type === "asset-group";
export const isImage = (type?: string) =>
  ["image", "scene", "role", "prop"].includes(type || "");
export const mediaUrl = (data: CustomNodeData) =>
  data.type === "video"
    ? data.videoUrl
    : data.type === "audio"
      ? data.audioUrl
      : data.imageUrl;
export const newId = (): string => crypto.randomUUID();
export const TOOL_PRESETS = [
  {
    id: "character-turnaround",
    label: "角色三视图",
    description: "正面、侧面、背面参考流程",
    count: 3,
    target: "image",
  },
  {
    id: "multi-angle-grid",
    label: "多机位九宫格",
    description: "九个机位的图片创作流程",
    count: 9,
    target: "image",
  },
  {
    id: "story-grid",
    label: "剧情四宫格",
    description: "起、承、转、合的画面编排",
    count: 4,
    target: "image",
  },
  {
    id: "cinematic",
    label: "电影感",
    description: "构图、光影与镜头风格预设",
    count: 1,
    target: "image",
  },
  {
    id: "portrait-master",
    label: "肖像创作",
    description: "人物特写与光线参考流程",
    count: 1,
    target: "image",
  },
  {
    id: "video-motion",
    label: "视频运镜",
    description: "推、拉、摇、移的镜头预设",
    count: 1,
    target: "video",
  },
  {
    id: "multi-angle-visual",
    label: "多角度预演",
    description: "可调节的空间构图与机位",
    count: 1,
    target: "3d-scene",
  },
] as const;
export function defaultData(type: NodeType): CustomNodeData {
  return {
    type,
    label: getNodeMeta(type).label,
    status: "idle",
    createdAt: Date.now(),
    updatedAt: Date.now(),
    aspectRatio: "16:9",
    model: "默认模型",
    resolution: "1080p",
    duration: 5,
    horizontalRotation: 0,
    verticalAngle: 0,
    focalLength: 50,
    mode: "text-to-video",
    activeTab: "custom",
    toolType: "character-turnaround",
    shots:
      type === "storyboard"
        ? [
            {
              id: newId(),
              title: "镜头 01",
              description: "",
              dialogue: "",
              duration: 5,
              camera: "中景",
            },
          ]
        : undefined,
  };
}

import type { Node, Edge } from "@xyflow/react";

export type NodeType =
  | "text"
  | "image"
  | "video"
  | "audio"
  | "script"
  | "tool"
  | "scene"
  | "role"
  | "prop"
  | "storyboard"
  | "video-merge"
  | "3d-scene"
  | "group"
  | "asset-group";
export interface Shot {
  id: string;
  title: string;
  description: string;
  dialogue: string;
  duration: number;
  camera: string;
}
export interface MediaVersion {
  id: string;
  url: string;
  name: string;
  createdAt: number;
}
export interface CustomNodeData extends Record<string, unknown> {
  type: NodeType;
  label: string;
  status?: "idle" | "processing" | "completed" | "error";
  createdAt: number;
  updatedAt: number;
  prompt?: string;
  model?: string;
  output?: string;
  customText?: string;
  activeTab?: "generate" | "custom";
  style?: string;
  aspectRatio?: string;
  resolution?: string;
  horizontalRotation?: number;
  verticalAngle?: number;
  focalLength?: number;
  imageUrl?: string;
  videoUrl?: string;
  audioUrl?: string;
  fileName?: string;
  mode?: "text-to-video" | "frame-to-video";
  duration?: number;
  enableAudio?: boolean;
  cameraMovement?: string;
  script?: string;
  pauseMarkers?: number[];
  intonations?: Array<{ position: number; type: string }>;
  waveform?: number[];
  toolType?: string;
  config?: Record<string, unknown>;
  color?: string;
  locked?: boolean;
  collapsed?: boolean;
  notes?: string;
  versions?: MediaVersion[];
  shots?: Shot[];
  sequence?: string[];
  trimStart?: number;
  trimEnd?: number;
  playbackRate?: number;
  volume?: number;
  voice?: string;
  pitch?: number;
}
export type TextNodeData = CustomNodeData;
export type ImageNodeData = CustomNodeData;
export type VideoNodeData = CustomNodeData;
export type AudioNodeData = CustomNodeData;
export type ScriptNodeData = CustomNodeData;
export type ToolNodeData = CustomNodeData;
export type CustomNode = Node<CustomNodeData, NodeType>;
export type CustomEdge = Edge;

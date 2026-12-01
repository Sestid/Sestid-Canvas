// 统一由画布事务维护历史，避免出现与实际节点状态脱节的第二套历史栈。
export { canvasStore as historyStore } from "./canvasStore";

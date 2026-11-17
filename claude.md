你是一名资深前端架构师，请帮我使用：

* React
* TypeScript
* Vite
* TailwindCSS
* React Flow（@xyflow/react）
* mobx

从 0 到 1 搭建一个仿 LibTV Canvas 的 AI 创作工作台页面。

要求：

## 一、整体页面布局

采用专业 SaaS 工作台布局：

### 1. 顶部 Header 区域

包含：

* Logo
* 项目名称
* 保存状态（已保存 / 保存中）
* Undo / Redo
* 运行按钮
* 导出按钮
* 用户头像
* 设置按钮

风格要求：

* 深色科技风
* 半透明毛玻璃效果
* 边框细腻
* hover 有高级感
* 类似 Midjourney + Figma + LibTV 的融合风格

---

### 2. 左侧 Sidebar 工具栏

包含：

#### 模块：

* 文本 Text
* 图片 Image
* 视频 Video
* 音频 Audio
* 脚本 Script
* 工具箱
* 模板库
* 我的素材

要求：

* 可折叠
* 支持 hover 展开
* 图标 + 文本
* 当前激活高亮
* 卡片式视觉风格

---

### 3. 中间 Infinite Canvas 核心区域

使用 React Flow 实现：

### 必须支持：

* 无限画布
* 节点拖拽
* 节点缩放
* 节点连接
* 平移画布
* 鼠标滚轮缩放
* MiniMap
* Controls
* Background 网格背景
* 多选节点
* Delete 删除节点
* 快捷键支持

参考：

React Flow 官方最佳实践 ([React Flow][1])

---

### 4. 右侧 Inspector 属性面板

用于展示：

* 当前节点信息
* Prompt 配置
* 模型选择
* 参数设置
* 输出预览
* 历史版本
* 节点运行状态

要求：

* 类似 Figma 属性栏
* 高级感
* 信息密度高
* 可滚动
* 表单美观

---

## 二、节点设计（重点）

请设计以下自定义节点：

### 1. textNode（文本节点）

包含：

tab1：
* 标题
* Prompt 输入
* 模型选择
* 生成按钮
tab2：
* 自定义输入文字

---

### 2. ImageNode（图片生成节点）

包含：

* Prompt输入
* 风格选择
* 比例、分辨率等参数选择
* 机位：水平旋转、垂直角度、焦距等
* 图片上传入口
* 图片预览

---

### 3. VideoNode（视频节点）

包含：文/图生视频，首尾帧生视频两个tab

* 图片输入
* 视频参数：比例、分辨率、时长、是否开启音效等
* 运镜
* 视频预览区域

---

### 4. AudioNode（音频节点）

包含：

* 台词输入框
* 停顿、语气词插入到台词里
* 音频波形占位图

---

### 5. ScriptNode（脚本节点）

包含：

* 标题
* Prompt 输入
* 模型选择
* 生成按钮

---

### 6. ToolNode（工具箱节点）

包含：

* 角色三视图
* 多机位九宫格
* 剧情推演四宫格
......

要求：

* 节点 UI 非常精致
* 强烈产品感
* 高级 SaaS 风格
* 类似真正商业产品

---

## 三、视觉风格要求（非常重要）

必须达到：

### 高级感

不是 demo，不是练习项目，要像真正商业产品。

视觉风格参考：

* Figma
* Linear
* Midjourney
* Runway
* LibTV
* Cursor
* v0
* Perplexity Pro

要求：

### UI 风格：

* 深色主题（主）
* 支持亮色主题（可选）
* 大圆角（rounded-2xl）
* 毛玻璃效果（backdrop-blur）
* 高级阴影（soft shadow）
* 微动效（Framer Motion）
* 高级 Hover 态
* 精细边框
* 字体层级优秀
* 留白舒服
* 信息密度合理

严禁：

* 廉价后台感
* 普通 Admin 风格
* Ant Design 既视感
* 低级组件堆砌感

---

## 四、代码要求

必须：

* 完整项目结构
* 可直接运行
* 类型安全
* 可维护
* 可扩展
* hooks 拆分合理
* components 拆分合理
* 页面结构清晰

请输出：

### 文件结构

### 所有核心代码

### 自定义节点代码

### 页面代码

### 状态管理方案

### 最佳实践说明

### 性能优化方案

### 后期扩展方案

要求：

代码质量必须达到：

## P8 / 高级前端工程师 水平

不是初级代码。

---

## 五、额外加分项（必须尽量实现）

如果可以，请加入：

* 节点搜索
* Command + K
* 快捷创建节点
* 右键菜单
* 拖拽上传
* 节点模板系统
* 自动布局（dagre）
* 保存到本地
* Undo / Redo
* 历史记录
* 协同编辑预留设计
* AI 自动生成 Workflow

这些功能会大幅提高产品完成度。

---

请优先输出：

## 第一步：

完整项目结构 + 核心架构设计

然后再逐步输出代码实现。

不要省略细节。

不要偷懒。

请按照真正商业项目标准输出。

---

# 二、核心目标

最终效果不是：

❌ Demo 页面

而是：

## 真正可以上线的 AI 创作工作台

即：

### “下一个 LibTV / Runway / Midjourney Studio”

级别的前端产品。

这才是目标。

[1]: https://reactflow.dev/api-reference/react-flow?utm_source=chatgpt.com "The ReactFlow component - React Flow"
[2]: https://www.reddit.com/r/reactjs/comments/1crndzs?utm_source=chatgpt.com "How does one create this in canvas?"

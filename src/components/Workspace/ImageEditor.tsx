import { useRef, useState, useEffect, useCallback } from "react";
import { observer } from "mobx-react-lite";
import { runInAction } from "mobx";
import {
  X,
  RotateCw,
  FlipHorizontal,
  FlipVertical,
  Undo2,
  Pencil,
  Crop,
  Check,
  Eraser,
  SlidersHorizontal,
} from "lucide-react";
import toast from "react-hot-toast";
import { uiStore } from "@/stores/uiStore";
import { canvasStore } from "@/stores/canvasStore";
import { loadImage } from "@/lib/files";
interface Stroke {
  points: { x: number; y: number }[];
  color: string;
  width: number;
}
export const ImageEditor = observer(() => {
  const node = canvasStore.nodes.find(
    (node) => node.id === uiStore.imageEditorId,
  );
  const url = node?.data.imageUrl;
  const canvas = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement>();
  const [rotation, setRotation] = useState(0);
  const [flipX, setFlipX] = useState(false);
  const [flipY, setFlipY] = useState(false);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturation, setSaturation] = useState(100);
  const [tool, setTool] = useState<"adjust" | "draw" | "crop">("adjust");
  const [color, setColor] = useState("#f37272");
  const [width, setWidth] = useState(5);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const drawing = useRef(false);
  const [loaded, setLoaded] = useState(false);
  const [crop, setCrop] = useState({ x: 0, y: 0, width: 100, height: 100 });
  const draw = useCallback(() => {
    const image = imageRef.current;
    const target = canvas.current;
    if (!image || !target) return;
    const swapped = rotation % 180 !== 0;
    const maxSize = 4096;
    const scale = Math.min(
      1,
      maxSize / Math.max(image.naturalWidth, image.naturalHeight),
    );
    const w = Math.round(image.naturalWidth * scale);
    const h = Math.round(image.naturalHeight * scale);
    target.width = swapped ? h : w;
    target.height = swapped ? w : h;
    const context = target.getContext("2d")!;
    context.save();
    context.translate(target.width / 2, target.height / 2);
    context.rotate((rotation * Math.PI) / 180);
    context.scale(flipX ? -1 : 1, flipY ? -1 : 1);
    context.filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%)`;
    context.drawImage(image, -w / 2, -h / 2, w, h);
    context.restore();
    strokes.forEach((stroke) => {
      context.beginPath();
      context.lineCap = "round";
      context.lineJoin = "round";
      context.strokeStyle = stroke.color;
      context.lineWidth = (stroke.width * target.width) / 800;
      stroke.points.forEach((point, index) =>
        index
          ? context.lineTo(point.x * target.width, point.y * target.height)
          : context.moveTo(point.x * target.width, point.y * target.height),
      );
      if (stroke.points.length === 1) {
        context.lineTo(
          stroke.points[0].x * target.width + 0.1,
          stroke.points[0].y * target.height + 0.1,
        );
      }
      context.stroke();
    });
  }, [rotation, flipX, flipY, brightness, contrast, saturation, strokes]);
  useEffect(() => {
    let active = true;
    if (url)
      void loadImage(url)
        .then((image) => {
          if (active) {
            imageRef.current = image;
            setLoaded(true);
          }
        })
        .catch((error) => toast.error(error.message));
    return () => {
      active = false;
    };
  }, [url]); // 调整参数只重绘，不重新解码。
  useEffect(draw, [draw, loaded]);
  if (!node || !url) return null;
  const point = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)),
    };
  };
  const apply = () => {
    const original = canvas.current;
    if (!original || !loaded) return;
    const output = document.createElement("canvas");
    const x = Math.round((original.width * crop.x) / 100),
      y = Math.round((original.height * crop.y) / 100);
    output.width = Math.max(
      1,
      Math.min(
        original.width - x,
        Math.round((original.width * crop.width) / 100),
      ),
    );
    output.height = Math.max(
      1,
      Math.min(
        original.height - y,
        Math.round((original.height * crop.height) / 100),
      ),
    );
    output
      .getContext("2d")!
      .drawImage(
        original,
        x,
        y,
        output.width,
        output.height,
        0,
        0,
        output.width,
        output.height,
      );
    const id = canvasStore.addDerived(node.id, "image", {
      imageUrl: output.toDataURL("image/png"),
      label: `${node.data.label} · 编辑`,
      fileName: `${node.data.label}-编辑.png`,
      status: "completed",
    });
    runInAction(() => {
      uiStore.imageEditorId = null;
    });
    uiStore.focus([id]);
    toast.success("已创建编辑结果，原图保留");
  };
  return (
    <div
      className="image-editor-modal"
      role="dialog"
      aria-modal="true"
      aria-label="图片编辑器"
    >
      <div className="fullscreen-header">
        <SlidersHorizontal size={18} />
        <strong>图片编辑</strong>
        <span className="muted">{node.data.label}</span>
        <div className="spacer" />
        <button className="button primary" disabled={!loaded} onClick={apply}>
          <Check size={14} />
          另存为新节点
        </button>
        <button
          className="icon-button"
          title="关闭图片编辑器"
          aria-label="关闭图片编辑器"
          onClick={() =>
            runInAction(() => {
              uiStore.imageEditorId = null;
            })
          }
        >
          <X size={20} />
        </button>
      </div>
      <div className="image-editor-main">
        <div className="image-editor-preview">
          <div className="image-canvas-wrapper">
            <canvas
              ref={canvas}
              style={{ cursor: tool === "draw" ? "crosshair" : "default" }}
              onPointerDown={(event) => {
                if (tool !== "draw") return;
                event.currentTarget.setPointerCapture(event.pointerId);
                drawing.current = true;
                setStrokes((current) => [
                  ...current,
                  { color, width, points: [point(event)] },
                ]);
              }}
              onPointerMove={(event) => {
                if (!drawing.current) return;
                const next = point(event);
                setStrokes((current) =>
                  current.map((stroke, index) =>
                    index === current.length - 1
                      ? { ...stroke, points: [...stroke.points, next] }
                      : stroke,
                  ),
                );
              }}
              onPointerUp={() => {
                drawing.current = false;
              }}
              onPointerCancel={() => {
                drawing.current = false;
              }}
            />
            {tool === "crop" && (
              <div
                className="crop-mask"
                style={{
                  left: `${crop.x}%`,
                  top: `${crop.y}%`,
                  width: `${crop.width}%`,
                  height: `${crop.height}%`,
                }}
              />
            )}
          </div>
        </div>
        <aside className="image-editor-controls">
          <div className="segmented">
            {(
              [
                { id: "adjust", icon: SlidersHorizontal, label: "调整" },
                { id: "crop", icon: Crop, label: "裁剪" },
                { id: "draw", icon: Pencil, label: "标注" },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                className={tool === item.id ? "active" : ""}
                onClick={() => setTool(item.id)}
              >
                <item.icon size={14} />
                {item.label}
              </button>
            ))}
          </div>
          {tool === "adjust" && (
            <>
              <h4>旋转与翻转</h4>
              <div className="editor-transform">
                <button
                  className="button"
                  onClick={() => {
                    setRotation((rotation + 90) % 360);
                    setStrokes([]);
                  }}
                >
                  <RotateCw size={15} />
                  90°
                </button>
                <button
                  className={`button ${flipX ? "active" : ""}`}
                  title="水平翻转"
                  onClick={() => {
                    setFlipX(!flipX);
                    setStrokes([]);
                  }}
                >
                  <FlipHorizontal size={16} />
                </button>
                <button
                  className={`button ${flipY ? "active" : ""}`}
                  title="垂直翻转"
                  onClick={() => {
                    setFlipY(!flipY);
                    setStrokes([]);
                  }}
                >
                  <FlipVertical size={16} />
                </button>
              </div>
              <h4>色彩调整</h4>
              {[
                { label: "亮度", value: brightness, set: setBrightness },
                { label: "对比度", value: contrast, set: setContrast },
                { label: "饱和度", value: saturation, set: setSaturation },
              ].map((item) => (
                <label className="editor-range" key={item.label}>
                  {item.label}
                  <span>{item.value}%</span>
                  <input
                    aria-label={item.label}
                    type="range"
                    min="0"
                    max="200"
                    value={item.value}
                    onChange={(event) => item.set(Number(event.target.value))}
                  />
                </label>
              ))}
            </>
          )}
          {tool === "crop" && (
            <>
              <h4>裁剪范围</h4>
              <div className="crop-presets">
                {[
                  { label: "完整", width: 100, height: 100 },
                  { label: "中心区域", width: 80, height: 80 },
                  { label: "上半幅", width: 100, height: 50 },
                ].map((item) => (
                  <button
                    key={item.label}
                    className="button"
                    onClick={() =>
                      setCrop({
                        x: item.label === "中心区域" ? 10 : 0,
                        y: item.label === "中心区域" ? 10 : 0,
                        width: item.width,
                        height: item.height,
                      })
                    }
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              {(["x", "y", "width", "height"] as const).map((field, index) => (
                <label className="editor-range" key={field}>
                  {["左侧", "顶部", "宽度", "高度"][index]}
                  <span>{crop[field]}%</span>
                  <input
                    aria-label={`裁剪${field}`}
                    type="range"
                    min={field === "width" || field === "height" ? 1 : 0}
                    max={
                      field === "width"
                        ? 100 - crop.x
                        : field === "height"
                          ? 100 - crop.y
                          : 99
                    }
                    value={crop[field]}
                    onChange={(event) => {
                      const value = Number(event.target.value);
                      setCrop((current) => ({
                        ...current,
                        [field]: value,
                        ...(field === "x"
                          ? { width: Math.min(current.width, 100 - value) }
                          : field === "y"
                            ? { height: Math.min(current.height, 100 - value) }
                            : {}),
                      }));
                    }}
                  />
                </label>
              ))}
            </>
          )}
          {tool === "draw" && (
            <>
              <h4>自由标注</h4>
              <label className="editor-range">
                画笔颜色
                <input
                  aria-label="画笔颜色"
                  type="color"
                  value={color}
                  onChange={(event) => setColor(event.target.value)}
                />
              </label>
              <label className="editor-range">
                画笔大小<span>{width}</span>
                <input
                  aria-label="画笔大小"
                  type="range"
                  min="1"
                  max="30"
                  value={width}
                  onChange={(event) => setWidth(Number(event.target.value))}
                />
              </label>
              <button
                className="button"
                disabled={!strokes.length}
                onClick={() => setStrokes(strokes.slice(0, -1))}
              >
                <Undo2 size={14} />
                撤销一笔
              </button>
              <button
                className="button"
                disabled={!strokes.length}
                onClick={() => setStrokes([])}
              >
                <Eraser size={14} />
                清除标注
              </button>
            </>
          )}
          <div className="editor-note">
            所有处理均在本机完成。输出 PNG，最大边长 4096
            像素。旋转或翻转会清除标注。
          </div>
          <button
            className="text-button"
            onClick={() => {
              setRotation(0);
              setFlipX(false);
              setFlipY(false);
              setBrightness(100);
              setContrast(100);
              setSaturation(100);
              setStrokes([]);
              setCrop({ x: 0, y: 0, width: 100, height: 100 });
            }}
          >
            <Undo2 size={14} />
            重置所有修改
          </button>
        </aside>
      </div>
    </div>
  );
});

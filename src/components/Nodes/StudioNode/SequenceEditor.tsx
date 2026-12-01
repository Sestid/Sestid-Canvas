import { useRef, useState } from "react";
import { observer } from "mobx-react-lite";
import { ArrowUp, ArrowDown, Play, ListVideo, Download } from "lucide-react";
import { canvasStore } from "@/stores/canvasStore";
import { downloadJSON } from "@/lib/files";
export const SequenceEditor = observer(({ nodeId }: { nodeId: string }) => {
  const node = canvasStore.nodes.find((node) => node.id === nodeId)!;
  const available = canvasStore
    .incoming(nodeId)
    .filter((source) => source.type === "video");
  const order = [
    ...(node.data.sequence || []).filter((id) =>
      available.some((source) => source.id === id),
    ),
    ...available
      .filter((source) => !node.data.sequence?.includes(source.id))
      .map((source) => source.id),
  ];
  const sources = order.map((id) =>
    available.find((source) => source.id === id)!,
  );
  const [playingId, setPlayingId] = useState<string | null>(null);
  const player = useRef<HTMLVideoElement>(null);
  const playable = sources.filter((source) => source.data.videoUrl);
  const playing = playable.find((source) => source.id === playingId);
  const reorder = (index: number, direction: number) => {
    const next = [...order];
    [next[index], next[index + direction]] = [
      next[index + direction],
      next[index],
    ];
    canvasStore.updateNode(nodeId, { sequence: next });
  };
  const nextVideo = () => {
    const index = playable.findIndex((source) => source.id === playingId);
    setPlayingId(playable[index + 1]?.id || null);
  };
  return (
    <div className="sequence-editor nodrag nowheel">
      {playing ? (
        <video
          key={playing.id}
          ref={player}
          src={playing.data.videoUrl}
          controls
          autoPlay
          onLoadedMetadata={() => {
            if (player.current)
              player.current.currentTime = playing.data.trimStart || 0;
          }}
          onTimeUpdate={() => {
            if (
              player.current &&
              playing.data.trimEnd &&
              player.current.currentTime >= playing.data.trimEnd
            )
              nextVideo();
          }}
          onEnded={nextVideo}
        />
      ) : (
        <div className="sequence-empty">
          <ListVideo size={32} />
          <p>把镜头串成一个故事</p>
          <small>将视频节点连线至此，再调整播放顺序</small>
        </div>
      )}
      <div className="sequence-list">
        {sources.map((source, index) => (
          <div key={source.id}>
            <span className="sequence-number">
              {String(index + 1).padStart(2, "0")}
            </span>
            <span>
              {source.data.label}
              <small>{source.data.videoUrl ? "可播放" : "待导入视频"}</small>
            </span>
            <button
              aria-label="上移视频"
              disabled={!index || node.data.locked}
              onClick={() => reorder(index, -1)}
            >
              <ArrowUp size={13} />
            </button>
            <button
              aria-label="下移视频"
              disabled={index === sources.length - 1 || node.data.locked}
              onClick={() => reorder(index, 1)}
            >
              <ArrowDown size={13} />
            </button>
          </div>
        ))}
      </div>
      <div className="sequence-actions">
        <button
          className="button"
          disabled={!playable.length}
          onClick={() => setPlayingId(playable[0]?.id || null)}
        >
          <Play size={13} />
          连续预览
        </button>
        <button
          className="button"
          disabled={!sources.length}
          onClick={() =>
            downloadJSON(
              {
                name: node.data.label,
                format: "sestid-sequence-v1",
                clips: sources.map((source) => ({
                  nodeId: source.id,
                  name: source.data.label,
                  fileName: source.data.fileName,
                  start: source.data.trimStart || 0,
                  end: source.data.trimEnd ?? null,
                })),
              },
              `${node.data.label}-序列.json`,
            )
          }
        >
          <Download size={13} />
          导出清单
        </button>
      </div>
      <p className="local-note">本地序列预览，保留原视频；不进行合成编码。</p>
    </div>
  );
});

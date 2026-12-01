import { loadImage } from "./files";
export async function splitImage(url: string, columns: number, rows: number) {
  const image = await loadImage(url);
  const results: string[] = [];
  for (let row = 0; row < rows; row++)
    for (let column = 0; column < columns; column++) {
      const canvas = document.createElement("canvas");
      canvas.width = Math.floor(image.naturalWidth / columns);
      canvas.height = Math.floor(image.naturalHeight / rows);
      const context = canvas.getContext("2d");
      if (!context || !canvas.width || !canvas.height)
        throw new Error("图片尺寸过小，无法拆分");
      context.drawImage(
        image,
        (column * image.naturalWidth) / columns,
        (row * image.naturalHeight) / rows,
        image.naturalWidth / columns,
        image.naturalHeight / rows,
        0,
        0,
        canvas.width,
        canvas.height,
      );
      results.push(canvas.toDataURL("image/png"));
    }
  return results;
}
export function captureFrame(video: HTMLVideoElement) {
  if (!video.videoWidth || video.readyState < 2)
    throw new Error("请等待视频加载后再截帧");
  const canvas = document.createElement("canvas");
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  canvas.getContext("2d")!.drawImage(video, 0, 0);
  return canvas.toDataURL("image/png");
}
export async function trimAudio(url: string, start: number, end?: number) {
  const context = new AudioContext();
  try {
    const buffer = await context.decodeAudioData(
      await (await fetch(url)).arrayBuffer(),
    );
    const first = Math.max(0, Math.floor(start * buffer.sampleRate));
    const last = Math.min(
      buffer.length,
      Math.floor((end ?? buffer.duration) * buffer.sampleRate),
    );
    if (last <= first)
      throw new Error("结束时间必须大于开始时间，且在音频范围内");
    const channels = buffer.numberOfChannels;
    const frames = last - first;
    const output = new ArrayBuffer(44 + frames * channels * 2);
    const view = new DataView(output);
    const string = (offset: number, text: string) => {
      [...text].forEach((character, index) =>
        view.setUint8(offset + index, character.charCodeAt(0)),
      );
    };
    string(0, "RIFF");
    view.setUint32(4, 36 + frames * channels * 2, true);
    string(8, "WAVE");
    string(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, channels, true);
    view.setUint32(24, buffer.sampleRate, true);
    view.setUint32(28, buffer.sampleRate * channels * 2, true);
    view.setUint16(32, channels * 2, true);
    view.setUint16(34, 16, true);
    string(36, "data");
    view.setUint32(40, frames * channels * 2, true);
    for (let index = 0; index < frames; index++)
      for (let channel = 0; channel < channels; channel++) {
        const sample = Math.max(
          -1,
          Math.min(1, buffer.getChannelData(channel)[first + index]),
        );
        view.setInt16(
          44 + (index * channels + channel) * 2,
          sample < 0 ? sample * 0x8000 : sample * 0x7fff,
          true,
        );
      }
    return await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.readAsDataURL(new Blob([output], { type: "audio/wav" }));
    });
  } finally {
    await context.close();
  }
}

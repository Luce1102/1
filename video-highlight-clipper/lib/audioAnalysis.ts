import fs from "node:fs";

export interface EnergyPoint {
  /** 動画先頭からの秒数 */
  t: number;
  /** 0〜1に正規化されたRMS音量 */
  rms: number;
}

interface WavInfo {
  sampleRate: number;
  numChannels: number;
  bitsPerSample: number;
  dataOffset: number;
  dataSize: number;
}

function parseWavHeader(buf: Buffer): WavInfo {
  if (buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WAVE") {
    throw new Error("WAVファイルの形式が不正です");
  }
  let offset = 12;
  let sampleRate = 16000;
  let numChannels = 1;
  let bitsPerSample = 16;
  let dataOffset = -1;
  let dataSize = 0;

  while (offset + 8 <= buf.length) {
    const chunkId = buf.toString("ascii", offset, offset + 4);
    const chunkSize = buf.readUInt32LE(offset + 4);
    const bodyStart = offset + 8;

    if (chunkId === "fmt ") {
      numChannels = buf.readUInt16LE(bodyStart + 2);
      sampleRate = buf.readUInt32LE(bodyStart + 4);
      bitsPerSample = buf.readUInt16LE(bodyStart + 14);
    } else if (chunkId === "data") {
      dataOffset = bodyStart;
      dataSize = Math.min(chunkSize, buf.length - bodyStart);
    }

    offset = bodyStart + chunkSize + (chunkSize % 2);
  }

  if (dataOffset < 0) {
    throw new Error("WAVファイルにdataチャンクが見つかりません");
  }

  return { sampleRate, numChannels, bitsPerSample, dataOffset, dataSize };
}

/**
 * mono 16-bit PCM WAV を読み込み、windowSec 刻みでRMS（実効音量）の時系列を計算する。
 * 外部ライブラリ不要でヘッダを自前でパースする軽量実装。
 */
export function computeEnergyProfile(wavPath: string, windowSec = 0.5): EnergyPoint[] {
  const buf = fs.readFileSync(wavPath);
  const { sampleRate, numChannels, bitsPerSample, dataOffset, dataSize } = parseWavHeader(buf);

  if (bitsPerSample !== 16) {
    throw new Error(`未対応のビット深度です: ${bitsPerSample}`);
  }

  const bytesPerSample = bitsPerSample / 8;
  const frameSize = bytesPerSample * numChannels;
  const totalFrames = Math.floor(dataSize / frameSize);
  const windowFrames = Math.max(1, Math.floor(sampleRate * windowSec));

  const points: EnergyPoint[] = [];
  let maxRms = 0;

  for (let start = 0; start < totalFrames; start += windowFrames) {
    const end = Math.min(start + windowFrames, totalFrames);
    let sumSq = 0;
    let count = 0;
    for (let i = start; i < end; i++) {
      const sampleOffset = dataOffset + i * frameSize;
      if (sampleOffset + 1 >= buf.length) break;
      const sample = buf.readInt16LE(sampleOffset);
      sumSq += sample * sample;
      count++;
    }
    const rmsRaw = count > 0 ? Math.sqrt(sumSq / count) : 0;
    if (rmsRaw > maxRms) maxRms = rmsRaw;
    points.push({ t: start / sampleRate, rms: rmsRaw });
  }

  // 0〜1に正規化（最大音量を1とする）
  const norm = maxRms > 0 ? maxRms : 1;
  for (const p of points) {
    p.rms = p.rms / norm;
  }

  return points;
}

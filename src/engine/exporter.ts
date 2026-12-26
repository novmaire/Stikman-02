import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import { VIDEO_SPECS } from '../data/storyboard';
import {
  VoiceOverSyncPlan,
  audioBufferToWavBlob,
  renderOfflineAudioMix,
} from './audioEngine';
import { RenderOptions, renderFrame } from './renderer';

export interface Mp4ExportOptions {
  renderOptions: RenderOptions;
  includeMusicSfx: boolean;
  voiceOverBuffer: AudioBuffer | null;
  includeVoiceOver: boolean;
  voiceOverPlan?: VoiceOverSyncPlan | null;
  dialogVoBuffer?: AudioBuffer | null;
  includeDialogVo?: boolean;
}

export interface Mp4ExportResult {
  previewUrl: string;
  downloadUrl: string;
  filename: string;
  hasAudio: boolean;
}

export interface ExportCallbacks {
  onProgress: (progress: number, currentTime: number, stageLabel?: string) => void;
  onComplete: (result: Mp4ExportResult) => void;
  onError: (message: string) => void;
}

export interface ExportController {
  cancel: () => void;
}

async function pickVideoCodec(): Promise<string | null> {
  if (typeof VideoEncoder === 'undefined') return null;
  const candidates = [
    'avc1.420028', // H.264 Baseline Level 4.0 (1080p)
    'avc1.4d002a', // H.264 Main Level 4.2
    'avc1.640028', // H.264 High Level 4.0
    'avc1.42E01F',
  ];
  for (const codec of candidates) {
    try {
      const res = await VideoEncoder.isConfigSupported({
        codec,
        width: VIDEO_SPECS.width,
        height: VIDEO_SPECS.height,
        bitrate: 6_500_000,
        framerate: VIDEO_SPECS.fps,
      });
      if (res.supported) return codec;
    } catch {
      // try next
    }
  }
  return null;
}

async function renderVideoWithWebCodecs(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  videoCodec: string,
  renderOptions: RenderOptions,
  isCancelled: () => boolean,
  onProgress: (progress: number, t: number) => void
): Promise<Uint8Array> {
  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: {
      codec: 'avc',
      width: VIDEO_SPECS.width,
      height: VIDEO_SPECS.height,
      frameRate: VIDEO_SPECS.fps,
    },
    fastStart: 'in-memory',
  });

  let encoderError: string | null = null;
  const videoEncoder = new VideoEncoder({
    output: (chunk, meta) => {
      muxer.addVideoChunk(chunk, meta);
    },
    error: (err) => {
      encoderError = err.message || 'Kesalahan encoding video H.264.';
    },
  });

  videoEncoder.configure({
    codec: videoCodec,
    width: VIDEO_SPECS.width,
    height: VIDEO_SPECS.height,
    bitrate: 6_500_000,
    framerate: VIDEO_SPECS.fps,
  });

  const totalFrames = VIDEO_SPECS.duration * VIDEO_SPECS.fps;
  const frameDurationUs = Math.round(1_000_000 / VIDEO_SPECS.fps);

  for (let frameIdx = 0; frameIdx < totalFrames; frameIdx++) {
    if (isCancelled() || encoderError) break;

    while (videoEncoder.encodeQueueSize > 8 && !isCancelled() && !encoderError) {
      await new Promise((r) => setTimeout(r, 4));
    }
    if (isCancelled() || encoderError) break;

    const t = frameIdx / VIDEO_SPECS.fps;
    renderFrame(ctx, t, renderOptions);

    const videoFrame = new VideoFrame(canvas, {
      timestamp: frameIdx * frameDurationUs,
      duration: frameDurationUs,
    });
    videoEncoder.encode(videoFrame, { keyFrame: frameIdx % 60 === 0 });
    videoFrame.close();

    if (frameIdx % 6 === 0 || frameIdx === totalFrames - 1) {
      onProgress((frameIdx + 1) / totalFrames, t);
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  if (isCancelled()) {
    try {
      videoEncoder.close();
    } catch {
      // ignore
    }
    throw new Error('CANCELLED');
  }
  if (encoderError) {
    throw new Error(encoderError);
  }

  await videoEncoder.flush();
  videoEncoder.close();
  muxer.finalize();

  return new Uint8Array(target.buffer);
}

async function renderVideoWithMediaRecorder(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  renderOptions: RenderOptions,
  isCancelled: () => boolean,
  onProgress: (progress: number, t: number) => void
): Promise<{ bytes: Uint8Array; ext: 'mp4' | 'webm' }> {
  if (typeof MediaRecorder === 'undefined' || typeof canvas.captureStream !== 'function') {
    throw new Error('Browser tidak mendukung perekaman kanvas untuk ekspor video.');
  }

  const mimeCandidates = [
    { mime: 'video/mp4;codecs=avc1', ext: 'mp4' as const },
    { mime: 'video/mp4', ext: 'mp4' as const },
    { mime: 'video/webm;codecs=vp9', ext: 'webm' as const },
    { mime: 'video/webm;codecs=vp8', ext: 'webm' as const },
    { mime: 'video/webm', ext: 'webm' as const },
  ];
  const chosen = mimeCandidates.find((c) => MediaRecorder.isTypeSupported(c.mime)) ?? {
    mime: '',
    ext: 'webm' as const,
  };

  renderFrame(ctx, 0, renderOptions);
  const stream = canvas.captureStream(VIDEO_SPECS.fps);
  const recorder = chosen.mime
    ? new MediaRecorder(stream, { mimeType: chosen.mime, videoBitsPerSecond: 6_500_000 })
    : new MediaRecorder(stream, { videoBitsPerSecond: 6_500_000 });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const stoppedPromise = new Promise<void>((resolve) => {
    recorder.onstop = () => resolve();
  });

  recorder.start(250);
  const startWall = performance.now();

  await new Promise<void>((resolve) => {
    const step = () => {
      if (isCancelled()) {
        resolve();
        return;
      }
      const elapsed = (performance.now() - startWall) / 1000;
      const t = Math.min(VIDEO_SPECS.duration, elapsed);
      renderFrame(ctx, t, renderOptions);
      onProgress(t / VIDEO_SPECS.duration, t);
      if (elapsed >= VIDEO_SPECS.duration) {
        resolve();
        return;
      }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });

  if (recorder.state !== 'inactive') {
    recorder.stop();
  }
  await stoppedPromise;
  stream.getTracks().forEach((tr) => tr.stop());

  if (isCancelled()) throw new Error('CANCELLED');

  const blob = new Blob(chunks, { type: chosen.mime || 'video/webm' });
  const buf = await blob.arrayBuffer();
  return { bytes: new Uint8Array(buf), ext: chosen.ext };
}

export function exportAnimationMP4(
  options: Mp4ExportOptions,
  callbacks: ExportCallbacks
): ExportController {
  let cancelled = false;

  const run = async () => {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = VIDEO_SPECS.width;
      canvas.height = VIDEO_SPECS.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        callbacks.onError('Gagal menyiapkan kanvas 1080×1920 untuk ekspor MP4.');
        return;
      }

      const wantAudio =
        options.includeMusicSfx ||
        (options.includeVoiceOver && Boolean(options.voiceOverBuffer)) ||
        (Boolean(options.includeDialogVo) && Boolean(options.dialogVoBuffer));

      // 1. Render full stereo 48kHz audio mix (Music + SFX + Dialog Naya + Voice Over)
      callbacks.onProgress(0.02, 0, 'Menyiapkan campuran audio Dialog, Voice Over & SFX...');
      const mixedBuffer = wantAudio
        ? await renderOfflineAudioMix({
            duration: VIDEO_SPECS.duration,
            includeMusicSfx: options.includeMusicSfx,
            voiceOverBuffer: options.voiceOverBuffer,
            includeVoiceOver: options.includeVoiceOver,
            voiceOverPlan: options.voiceOverPlan ?? null,
            dialogVoBuffer: options.dialogVoBuffer ?? null,
            includeDialogVo: Boolean(options.includeDialogVo),
            sampleRate: 48000,
          })
        : null;

      const mixedAudioWavBlob = mixedBuffer ? audioBufferToWavBlob(mixedBuffer) : null;

      if (cancelled) return;

      // 2. Render video frames (WebCodecs H.264 preferred; MediaRecorder fallback)
      const videoCodec = await pickVideoCodec();
      let videoBytes: Uint8Array;
      let videoExt: 'mp4' | 'webm' = 'mp4';

      if (videoCodec) {
        videoBytes = await renderVideoWithWebCodecs(
          canvas,
          ctx,
          videoCodec,
          options.renderOptions,
          () => cancelled,
          (p, t) =>
            callbacks.onProgress(
              0.04 + p * 0.82,
              t,
              'Merender video 1080×1920 @ 30 FPS...'
            )
        );
      } else {
        const rec = await renderVideoWithMediaRecorder(
          canvas,
          ctx,
          options.renderOptions,
          () => cancelled,
          (p, t) =>
            callbacks.onProgress(
              0.04 + p * 0.82,
              t,
              'Merekam frame video 1080×1920...'
            )
        );
        videoBytes = rec.bytes;
        videoExt = rec.ext;
      }

      if (cancelled) return;

      // 3. Mux Video + Audio on server via FFmpeg (H.264 + AAC-LC stereo + faststart)
      callbacks.onProgress(0.89, VIDEO_SPECS.duration, 'Menggabungkan video, Voice Over & SFX ke MP4 (AAC)...');

      const sessionRes = await fetch('/api/export/session', { method: 'POST' });
      if (!sessionRes.ok) {
        throw new Error('Server FFmpeg tidak tersedia untuk menggabungkan audio MP4.');
      }
      const { id } = (await sessionRes.json()) as { id: string };

      const videoUpload = await fetch(`/api/export/${id}/video`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/octet-stream',
          'x-video-ext': videoExt,
        },
        body: new Blob([videoBytes.slice()]),
      });
      if (!videoUpload.ok) {
        throw new Error('Gagal mengunggah stream video ke server muxing.');
      }

      callbacks.onProgress(0.93, VIDEO_SPECS.duration, 'Mengunggah audio Voice Over & SFX...');

      if (mixedAudioWavBlob) {
        const audioUpload = await fetch(`/api/export/${id}/audio`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/octet-stream' },
          body: mixedAudioWavBlob,
        });
        if (!audioUpload.ok) {
          throw new Error('Gagal mengunggah audio campuran ke server muxing.');
        }
      }

      if (cancelled) return;

      callbacks.onProgress(0.97, VIDEO_SPECS.duration, 'Finalisasi & verifikasi audio AAC...');
      const finalRes = await fetch(`/api/export/${id}/finalize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ wantAudio }),
      });

      const finalJson = (await finalRes.json()) as {
        ok?: boolean;
        error?: string;
        hasAudio?: boolean;
        previewUrl?: string;
        downloadUrl?: string;
      };

      if (!finalRes.ok || !finalJson.ok || !finalJson.previewUrl || !finalJson.downloadUrl) {
        throw new Error(finalJson.error || 'Gagal menyelesaikan ekspor MP4 dengan audio.');
      }

      callbacks.onProgress(1, VIDEO_SPECS.duration, 'Selesai!');
      callbacks.onComplete({
        previewUrl: finalJson.previewUrl,
        downloadUrl: finalJson.downloadUrl,
        filename: 'lima-menit-lagi-1080x1920.mp4',
        hasAudio: Boolean(finalJson.hasAudio),
      });
    } catch (err) {
      if (err instanceof Error && err.message === 'CANCELLED') {
        return;
      }
      if (!cancelled) {
        callbacks.onError(
          err instanceof Error ? err.message : 'Gagal mengekspor video MP4.'
        );
      }
    }
  };

  void run();

  return {
    cancel: () => {
      cancelled = true;
    },
  };
}

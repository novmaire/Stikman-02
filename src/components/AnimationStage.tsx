import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  MessageSquare,
  Mic,
  MicOff,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Trash2,
  Type,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  ALL_NARRATIVE_BEATS,
  DEFAULT_DIALOG_VO_URL,
  DEFAULT_NARRATOR_VO_URL,
  FULL_TTS_NARRATION_SCRIPT,
  STORYBOARD_SCENES,
  VIDEO_SPECS,
  getSceneAtTime,
} from '../data/storyboard';
import {
  StoryboardAudioEngine,
  VoiceOverSyncPlan,
  audioBufferToWavBlob,
  decodeAudioFile,
  decodeAudioFromUrl,
  analyzeVoiceOverBuffer,
  renderOfflineAudioMix,
} from '../engine/audioEngine';
import {
  ExportController,
  Mp4ExportResult,
  exportAnimationMP4,
} from '../engine/exporter';
import { renderFrame } from '../engine/renderer';

interface AnimationStageProps {
  currentTime: number;
  isPlaying: boolean;
  onTimeChange: (t: number) => void;
  onPlayingChange: (playing: boolean) => void;
  exportTriggerCount: number;
}

function formatTimecode(seconds: number): string {
  const s = Math.max(0, Math.min(VIDEO_SPECS.duration, seconds));
  const mins = Math.floor(s / 60);
  const secs = Math.floor(s % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const AnimationStage: React.FC<AnimationStageProps> = ({
  currentTime,
  isPlaying,
  onTimeChange,
  onPlayingChange,
  exportTriggerCount,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const audioRef = useRef<StoryboardAudioEngine | null>(null);
  const exportCtrlRef = useRef<ExportController | null>(null);

  const timeRef = useRef(currentTime);
  timeRef.current = currentTime;

  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;

  const voInputRef = useRef<HTMLInputElement | null>(null);

  const [mutedAudio, setMutedAudio] = useState(false);
  const [showSpeechBubbles, setShowSpeechBubbles] = useState(true);
  const [showTopNarrative, setShowTopNarrative] = useState(true);
  const [showWatermark, setShowWatermark] = useState(true);
  const [narrativeTextScale, setNarrativeTextScale] = useState(1.0);
  const [copiedScript, setCopiedScript] = useState<'scene' | 'all' | null>(null);

  const [voiceOverInfo, setVoiceOverInfo] = useState<{
    fileName: string;
    buffer: AudioBuffer;
    duration: number;
    downloadUrl: string;
    plan: VoiceOverSyncPlan;
  } | null>(null);
  const [voiceOverMuted, setVoiceOverMuted] = useState(false);
  const [voiceOverError, setVoiceOverError] = useState<string | null>(null);

  const [dialogVoBuffer, setDialogVoBuffer] = useState<AudioBuffer | null>(null);
  const [dialogVoMuted, setDialogVoMuted] = useState(false);
  const dialogVoPromiseRef = useRef<Promise<AudioBuffer | null> | null>(null);
  const narratorVoPromiseRef = useRef<Promise<AudioBuffer | null> | null>(null);
  const userClearedVoRef = useRef(false);

  const [mixedAudioUrl, setMixedAudioUrl] = useState<string | null>(null);

  const [exportState, setExportState] = useState<{
    active: boolean;
    progress: number;
    time: number;
    stageLabel: string;
    error: string | null;
    result: Mp4ExportResult | null;
  }>({
    active: false,
    progress: 0,
    time: 0,
    stageLabel: '',
    error: null,
    result: null,
  });

  // Initialize fallback engine & optional bundled Narrator / dialog audio tracks
  useEffect(() => {
    audioRef.current = new StoryboardAudioEngine();
    let cancelled = false;

    if (DEFAULT_DIALOG_VO_URL) {
      const dialogPromise = decodeAudioFromUrl(DEFAULT_DIALOG_VO_URL)
        .then((buf) => {
          if (!cancelled) {
            setDialogVoBuffer(buf);
          }
          return buf;
        })
        .catch(() => null);
      dialogVoPromiseRef.current = dialogPromise;
    } else {
      dialogVoPromiseRef.current = Promise.resolve(null);
    }

    if (DEFAULT_NARRATOR_VO_URL) {
      const narratorUrl = DEFAULT_NARRATOR_VO_URL;
      const narratorPromise = decodeAudioFromUrl(narratorUrl)
        .then((buf) => {
          if (!cancelled && !userClearedVoRef.current) {
            setVoiceOverInfo({
              fileName: 'VO Narator Bawaan',
              buffer: buf,
              duration: buf.duration,
              downloadUrl: narratorUrl,
              plan: {
                mode: 'timeline',
                sliceCues: [],
                narrativeBeats: ALL_NARRATIVE_BEATS,
              },
            });
          }
          return buf;
        })
        .catch(() => null);
      narratorVoPromiseRef.current = narratorPromise;
    } else {
      narratorVoPromiseRef.current = Promise.resolve(null);
    }

    return () => {
      cancelled = true;
      audioRef.current?.dispose();
      exportCtrlRef.current?.cancel();
    };
  }, []);

  // Build locked HTML5 <audio> preview track matching exact MP4 export audio mix
  useEffect(() => {
    let cancelled = false;
    const includeVo = Boolean(voiceOverInfo) && !voiceOverMuted;
    const includeDialog = Boolean(dialogVoBuffer) && !dialogVoMuted;
    const includeSfx = !mutedAudio;

    if (!includeSfx && !includeVo && !includeDialog) {
      setMixedAudioUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      return;
    }

    renderOfflineAudioMix({
      duration: VIDEO_SPECS.duration,
      includeMusicSfx: includeSfx,
      voiceOverBuffer: voiceOverInfo?.buffer ?? null,
      includeVoiceOver: includeVo,
      voiceOverPlan: voiceOverInfo?.plan ?? null,
      dialogVoBuffer,
      includeDialogVo: includeDialog,
      sampleRate: 48000,
    })
      .then((buffer) => {
        if (cancelled) return;
        const url = URL.createObjectURL(audioBufferToWavBlob(buffer));
        setMixedAudioUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return url;
        });
      })
      .catch(() => {
        // Fallback engine stays ready
      });

    return () => {
      cancelled = true;
    };
  }, [mutedAudio, voiceOverInfo, voiceOverMuted, dialogVoBuffer, dialogVoMuted]);

  useEffect(() => {
    audioRef.current?.setMuted(mutedAudio);
  }, [mutedAudio]);

  useEffect(() => {
    audioRef.current?.setVoiceOverBuffer(
      voiceOverInfo?.buffer ?? null,
      timeRef.current,
      voiceOverInfo?.plan ?? null
    );
  }, [voiceOverInfo]);

  useEffect(() => {
    audioRef.current?.setVoiceOverMuted(voiceOverMuted);
  }, [voiceOverMuted]);

  useEffect(() => {
    audioRef.current?.setDialogVoBuffer(dialogVoBuffer, timeRef.current);
  }, [dialogVoBuffer]);

  useEffect(() => {
    audioRef.current?.setDialogVoMuted(dialogVoMuted);
  }, [dialogVoMuted]);

  // Draw frame whenever time or display options change
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderFrame(ctx, currentTime, {
      showSpeechBubbles,
      showTopNarrative,
      narrativeFontScale: narrativeTextScale,
      showWatermark,
      narrativeBeats:
        voiceOverInfo && !voiceOverMuted ? voiceOverInfo.plan.narrativeBeats : undefined,
    });
  }, [
    currentTime,
    showSpeechBubbles,
    showTopNarrative,
    narrativeTextScale,
    showWatermark,
    voiceOverInfo,
    voiceOverMuted,
  ]);

  // Playback loop synced to HTML5 <audio> mix (guaranteed parity with exported MP4)
  useEffect(() => {
    const audioEl = previewAudioRef.current;

    if (!isPlaying) {
      if (audioEl && !audioEl.paused) {
        audioEl.pause();
      }
      audioRef.current?.pause();
      return;
    }

    let startAt = timeRef.current;
    if (startAt >= VIDEO_SPECS.duration - 0.05) {
      startAt = 0;
      timeRef.current = 0;
      onTimeChange(0);
    }

    let usingHtmlAudio = false;
    if (audioEl && mixedAudioUrl) {
      try {
        if (Math.abs(audioEl.currentTime - startAt) > 0.12) {
          audioEl.currentTime = startAt;
        }
        const p = audioEl.play();
        if (p && typeof p.catch === 'function') {
          void p.catch(() => {
            audioRef.current?.start(startAt);
          });
        }
        usingHtmlAudio = true;
      } catch {
        audioRef.current?.start(startAt);
      }
    } else if (
      !mixedAudioUrl &&
      (!mutedAudio || (voiceOverInfo && !voiceOverMuted) || (dialogVoBuffer && !dialogVoMuted))
    ) {
      audioRef.current?.start(startAt);
    }

    let lastNow = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      if (!isPlayingRef.current) return;
      const dt = Math.min(0.1, (now - lastNow) / 1000);
      lastNow = now;

      let nextTime = timeRef.current + dt;
      if (usingHtmlAudio && audioEl && !audioEl.paused && !audioEl.ended) {
        nextTime = audioEl.currentTime;
      }

      if (nextTime >= VIDEO_SPECS.duration) {
        timeRef.current = VIDEO_SPECS.duration;
        onTimeChange(VIDEO_SPECS.duration);
        onPlayingChange(false);
        if (audioEl && !audioEl.paused) audioEl.pause();
        audioRef.current?.pause();
        return;
      }

      timeRef.current = nextTime;
      onTimeChange(nextTime);
      if (!usingHtmlAudio) {
        audioRef.current?.update(nextTime);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [isPlaying, mixedAudioUrl, mutedAudio, voiceOverInfo, voiceOverMuted, dialogVoBuffer, dialogVoMuted, onTimeChange, onPlayingChange]);

  const handleTogglePlay = () => {
    const audioEl = previewAudioRef.current;
    if (isPlaying) {
      if (audioEl && !audioEl.paused) audioEl.pause();
      onPlayingChange(false);
    } else {
      const startAt = currentTime >= VIDEO_SPECS.duration - 0.05 ? 0 : currentTime;
      if (currentTime >= VIDEO_SPECS.duration - 0.05) {
        onTimeChange(0);
      }
      if (audioEl && mixedAudioUrl) {
        try {
          audioEl.currentTime = startAt;
          void audioEl.play()?.catch(() => {});
        } catch {
          // ignore
        }
      }
      onPlayingChange(true);
    }
  };

  const handleSeek = (nextTime: number) => {
    const clamped = Math.max(0, Math.min(VIDEO_SPECS.duration, nextTime));
    timeRef.current = clamped;
    onTimeChange(clamped);
    if (previewAudioRef.current && mixedAudioUrl) {
      try {
        previewAudioRef.current.currentTime = clamped;
      } catch {
        // ignore
      }
    }
    audioRef.current?.seek(clamped);
  };

  const handleRestart = () => {
    handleSeek(0);
    onPlayingChange(true);
  };

  const handleVoiceOverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setVoiceOverError(null);
    try {
      const buffer = await decodeAudioFile(file);
      const plan = analyzeVoiceOverBuffer(buffer);
      const customUrl = URL.createObjectURL(file);
      setVoiceOverInfo((prev) => {
        if (prev && prev.downloadUrl.startsWith('blob:')) {
          URL.revokeObjectURL(prev.downloadUrl);
        }
        return {
          fileName: file.name,
          buffer,
          duration: buffer.duration,
          downloadUrl: customUrl,
          plan,
        };
      });
      userClearedVoRef.current = false;
      setVoiceOverMuted(false);
      setShowTopNarrative(true);
    } catch {
      setVoiceOverError(
        'Format audio tidak terbaca oleh browser. Gunakan file MP3, WAV, M4A, atau OGG.'
      );
    }
  };

  const handleClearVoiceOver = () => {
    userClearedVoRef.current = true;
    setVoiceOverInfo((prev) => {
      if (prev && prev.downloadUrl.startsWith('blob:')) {
        URL.revokeObjectURL(prev.downloadUrl);
      }
      return null;
    });
    setVoiceOverMuted(false);
    setVoiceOverError(null);
  };

  const handleCopyScript = async (mode: 'scene' | 'all', text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedScript(mode);
      setTimeout(() => setCopiedScript(null), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const startExport = async () => {
    if (exportState.active) return;
    onPlayingChange(false);

    setExportState({
      active: true,
      progress: 0.01,
      time: 0,
      stageLabel: 'Menyiapkan trek audio & kanvas 1080×1920...',
      error: null,
      result: null,
    });

    let voBuffer = voiceOverInfo?.buffer ?? null;
    let voPlan = voiceOverInfo?.plan ?? null;
    if (!voBuffer && !voiceOverMuted && !userClearedVoRef.current && narratorVoPromiseRef.current) {
      const resolvedVo = await narratorVoPromiseRef.current;
      if (resolvedVo && !userClearedVoRef.current) {
        voBuffer = resolvedVo;
        voPlan = {
          mode: 'timeline',
          sliceCues: [],
          narrativeBeats: ALL_NARRATIVE_BEATS,
        };
      }
    }
    const resolvedDialogBuffer =
      dialogVoBuffer ?? (dialogVoPromiseRef.current ? await dialogVoPromiseRef.current : null);

    exportCtrlRef.current = exportAnimationMP4(
      {
        renderOptions: {
          showSpeechBubbles,
          showTopNarrative,
          narrativeFontScale: narrativeTextScale,
          showWatermark,
          narrativeBeats:
            voPlan && !voiceOverMuted ? voPlan.narrativeBeats : undefined,
        },
        includeMusicSfx: !mutedAudio,
        voiceOverBuffer: voBuffer,
        includeVoiceOver: Boolean(voBuffer) && !voiceOverMuted,
        voiceOverPlan: voPlan,
        dialogVoBuffer: resolvedDialogBuffer,
        includeDialogVo: Boolean(resolvedDialogBuffer) && !dialogVoMuted,
      },
      {
        onProgress: (progress, time, stageLabel) => {
          setExportState((prev) => ({
            ...prev,
            progress,
            time,
            stageLabel: stageLabel ?? prev.stageLabel,
          }));
        },
        onComplete: (result) => {
          setExportState({
            active: false,
            progress: 1,
            time: VIDEO_SPECS.duration,
            stageLabel: 'Selesai!',
            error: null,
            result,
          });
          try {
            const a = document.createElement('a');
            a.href = result.downloadUrl;
            a.download = result.filename;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
          } catch {
            // Manual download button remains visible
          }
        },
        onError: (message) => {
          setExportState({
            active: false,
            progress: 0,
            time: 0,
            stageLabel: '',
            error: message,
            result: null,
          });
        },
      }
    );
  };

  const cancelExport = () => {
    exportCtrlRef.current?.cancel();
    setExportState((prev) => ({
      ...prev,
      active: false,
      progress: 0,
      stageLabel: '',
    }));
  };

  useEffect(() => {
    if (exportTriggerCount > 0) {
      startExport();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exportTriggerCount]);

  const activeScene = getSceneAtTime(currentTime);
  const currentFrame = Math.min(
    VIDEO_SPECS.duration * VIDEO_SPECS.fps,
    Math.floor(currentTime * VIDEO_SPECS.fps)
  );
  const totalFrames = VIDEO_SPECS.duration * VIDEO_SPECS.fps;

  return (
    <section
      id="pemutar"
      className="mx-auto max-w-7xl px-6 pt-8 pb-14 lg:px-10"
    >
      {/* Editorial Title & Unboxed Specs */}
      <div className="mb-8 flex flex-col gap-3 border-b border-white/10 pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-medium tracking-wide text-[#F6C453]">
            Film Animasi 2D Minimalist Stickman · Comedy Slice of Life · SerasaAnim
          </p>
          <h1 className="mt-1.5 text-3xl font-semibold tracking-tight text-[#F4F3EE] sm:text-4xl">
            {VIDEO_SPECS.title}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#9EA3B3] font-mono-tabular">
          <span>1080 × 1920</span>
          <span aria-hidden="true">·</span>
          <span>Vertikal 9:16</span>
          <span aria-hidden="true">·</span>
          <span>30 FPS</span>
          <span aria-hidden="true">·</span>
          <span>63 Detik</span>
        </div>
      </div>

      {/* Main Screening Split: 9:16 Video Frame + Synchronized Scene Inspector */}
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
        {/* Left/Center: 9:16 Video Canvas Stage */}
        <div className="lg:col-span-6 xl:col-span-5">
          <div className="mx-auto flex max-w-[380px] flex-col items-center">
            <div
              onClick={handleTogglePlay}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === ' ' || e.key === 'Enter') {
                  e.preventDefault();
                  handleTogglePlay();
                }
              }}
              aria-label={isPlaying ? 'Jeda video animasi' : 'Putar video animasi'}
              className="group relative aspect-[9/16] w-full cursor-pointer overflow-hidden rounded-2xl border border-white/15 bg-[#07080D] shadow-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F6C453]"
            >
              <canvas
                ref={canvasRef}
                width={VIDEO_SPECS.width}
                height={VIDEO_SPECS.height}
                className="h-full w-full block object-contain"
              />
              {mixedAudioUrl && (
                <audio
                  ref={previewAudioRef}
                  src={mixedAudioUrl}
                  preload="auto"
                  playsInline
                  className="hidden"
                />
              )}

              {!isPlaying && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/25 transition-opacity">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full border border-white/25 bg-[#0E1018]/90 text-[#F6C453] shadow-lg transition-transform group-hover:scale-105">
                    <Play className="ml-1 h-7 w-7 fill-current" />
                  </div>
                </div>
              )}
            </div>

            {/* Scrubber & Transport Bar */}
            <div className="mt-4 w-full rounded-xl border border-white/10 bg-[#12141D] p-3.5">
              {/* 8-Scene Segmented Progress Scrubber */}
              <div className="relative mb-3">
                <div className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full bg-white/10">
                  {STORYBOARD_SCENES.map((scene) => {
                    const segWidth =
                      ((scene.end - scene.start) / VIDEO_SPECS.duration) * 100;
                    const segProgress = Math.max(
                      0,
                      Math.min(
                        1,
                        (currentTime - scene.start) / (scene.end - scene.start)
                      )
                    );
                    return (
                      <div
                        key={scene.id}
                        style={{ width: `${segWidth}%` }}
                        className="relative h-full bg-white/10"
                      >
                        <div
                          style={{ width: `${segProgress * 100}%` }}
                          className="h-full bg-[#F6C453]"
                        />
                      </div>
                    );
                  })}
                </div>
                <input
                  type="range"
                  min={0}
                  max={VIDEO_SPECS.duration}
                  step={1 / VIDEO_SPECS.fps}
                  value={currentTime}
                  onChange={(e) => handleSeek(parseFloat(e.target.value))}
                  aria-label="Garis waktu animasi"
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                />
              </div>

              {/* Primary Playback Controls & Timecode */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleTogglePlay}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#F6C453] px-3.5 py-2 text-xs font-semibold text-[#0B0D14] transition-colors hover:bg-[#FFD36E] whitespace-nowrap shrink-0"
                  >
                    {isPlaying ? (
                      <>
                        <Pause className="h-3.5 w-3.5 fill-current" />
                        <span>Jeda</span>
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5 fill-current" />
                        <span>Putar</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleRestart}
                    title="Ulang dari awal"
                    aria-label="Ulang dari awal"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-[#D2D5E0] transition-colors hover:bg-white/10 hover:text-white"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="text-xs text-[#C6CAD6] font-mono-tabular">
                  {formatTimecode(currentTime)} / {formatTimecode(VIDEO_SPECS.duration)}
                </div>
              </div>

              {/* Secondary Audio, Visual & Watermark Toggles */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-1.5 border-t border-white/10 pt-3">
                <button
                  type="button"
                  onClick={() => setMutedAudio((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    !mutedAudio
                      ? 'bg-white/10 text-[#F4F3EE]'
                      : 'bg-transparent text-[#7B8194] hover:text-[#C6CAD6]'
                  }`}
                >
                  {mutedAudio ? (
                    <VolumeX className="h-3.5 w-3.5" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5 text-[#F6C453]" />
                  )}
                  <span>Musik &amp; SFX</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowSpeechBubbles((v) => !v)}
                  title="Tampilkan balon dialog"
                  className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    showSpeechBubbles
                      ? 'bg-white/10 text-[#F4F3EE]'
                      : 'text-[#7B8194] hover:text-[#C6CAD6]'
                  }`}
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  <span>Balon Dialog</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowTopNarrative((v) => !v)}
                  title="Tampilkan teks keadaan & narasi di bagian atas frame"
                  className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    showTopNarrative
                      ? 'bg-white/10 text-[#F6C453]'
                      : 'text-[#7B8194] hover:text-[#C6CAD6]'
                  }`}
                >
                  <Type className="h-3.5 w-3.5" />
                  <span>Teks Narasi</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowWatermark((v) => !v)}
                  title="Tampilkan watermark @serasaanim di kanan bawah"
                  className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    showWatermark
                      ? 'bg-white/10 text-[#F6C453]'
                      : 'text-[#7B8194] hover:text-[#C6CAD6]'
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Watermark</span>
                </button>
              </div>
            </div>

            {/* Voice Over & Narrative Text Size Control */}
            <div className="mt-3 w-full rounded-xl border border-white/10 bg-[#12141D] p-3.5">
              <input
                ref={voInputRef}
                type="file"
                accept="audio/*,.mp3,.wav,.m4a,.ogg,.aac"
                onChange={handleVoiceOverUpload}
                className="hidden"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#F4F3EE]">
                    Voice Over Narator (.mp3 / .wav)
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#8E94A6]">
                    {voiceOverInfo
                      ? 'VO Narator siap dipadukan dengan musik komedi & SFX ke pratinjau maupun .mp4.'
                      : 'Musik komedi & SFX prosedural aktif; unggah rekaman VO Narator jika ingin dipadukan.'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => voInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#F6C453]/40 bg-[#F6C453]/10 px-3 py-1.5 text-xs font-medium text-[#F6C453] transition-colors hover:bg-[#F6C453]/20 whitespace-nowrap shrink-0"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>{voiceOverInfo ? 'Ganti Audio VO' : 'Unggah VO Narator'}</span>
                </button>
              </div>

              {(DEFAULT_DIALOG_VO_URL || dialogVoBuffer) && (
                <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/10 pt-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium text-[#E7E5DE]">
                      Suara Balon Dialog Tersinkron
                    </p>
                    <p className="text-[11px] text-[#8E94A6] font-mono-tabular">
                      {dialogVoBuffer
                        ? `Terpasang otomatis · ${formatTimecode(dialogVoBuffer.duration)}`
                        : 'Memuat audio dialog...'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDialogVoMuted((m) => !m)}
                    title={dialogVoMuted ? 'Nyalakan Suara Dialog' : 'Bisukan Suara Dialog'}
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs transition-colors whitespace-nowrap shrink-0 ${
                      !dialogVoMuted
                        ? 'bg-white/10 text-[#F6C453]'
                        : 'text-[#7B8194] hover:text-[#C6CAD6]'
                    }`}
                  >
                    {dialogVoMuted ? (
                      <VolumeX className="h-3.5 w-3.5" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5" />
                    )}
                    <span>{dialogVoMuted ? 'Dialog Bisu' : 'Dialog Aktif'}</span>
                  </button>
                </div>
              )}

              {/* Adjustable Narrative Text Size Slider */}
              <div className="mt-3 border-t border-white/10 pt-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="narrative-text-scale"
                    className="text-xs font-medium text-[#D2D5E0]"
                  >
                    Ukuran Teks Narasi
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono-tabular text-[#F6C453]">
                      {Math.round(narrativeTextScale * 100)}%
                    </span>
                    {Math.abs(narrativeTextScale - 1.0) > 0.01 && (
                      <button
                        type="button"
                        onClick={() => setNarrativeTextScale(1.0)}
                        className="text-[11px] text-[#8E94A6] underline-offset-2 hover:text-[#F4F3EE] hover:underline whitespace-nowrap"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>
                <div className="mt-1.5 flex items-center gap-2.5">
                  <button
                    type="button"
                    aria-label="Perkecil teks narasi"
                    onClick={() =>
                      setNarrativeTextScale((s) => Math.max(0.75, +(s - 0.05).toFixed(2)))
                    }
                    className="inline-flex h-6 w-6 items-center justify-center rounded border border-white/10 bg-white/5 text-[11px] font-semibold text-[#D2D5E0] hover:bg-white/10"
                  >
                    A-
                  </button>
                  <input
                    id="narrative-text-scale"
                    type="range"
                    min={0.75}
                    max={1.3}
                    step={0.05}
                    value={narrativeTextScale}
                    onChange={(e) => setNarrativeTextScale(parseFloat(e.target.value))}
                    className="h-1.5 flex-1 cursor-pointer accent-[#F6C453]"
                  />
                  <button
                    type="button"
                    aria-label="Perbesar teks narasi"
                    onClick={() =>
                      setNarrativeTextScale((s) => Math.min(1.3, +(s + 0.05).toFixed(2)))
                    }
                    className="inline-flex h-6 w-6 items-center justify-center rounded border border-white/10 bg-white/5 text-xs font-semibold text-[#D2D5E0] hover:bg-white/10"
                  >
                    A+
                  </button>
                </div>
              </div>

              {voiceOverInfo && (
                <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/10 pt-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium text-[#E7E5DE]">
                      {voiceOverInfo.fileName}
                    </p>
                    <p className="text-[11px] text-[#8E94A6] font-mono-tabular">
                      Durasi {formatTimecode(voiceOverInfo.duration)} ·{' '}
                      {voiceOverInfo.plan.mode === 'segmented'
                        ? 'Tersinkron otomatis per adegan (8 bagian)'
                        : 'Tersinkron presisi mengikuti Voice Over (63 dtk)'}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setVoiceOverMuted((m) => !m)}
                      title={voiceOverMuted ? 'Nyalakan Voice Over' : 'Bisukan Voice Over'}
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs transition-colors whitespace-nowrap shrink-0 ${
                        !voiceOverMuted
                          ? 'bg-white/10 text-[#F6C453]'
                          : 'text-[#7B8194] hover:text-[#C6CAD6]'
                      }`}
                    >
                      {voiceOverMuted ? (
                        <MicOff className="h-3.5 w-3.5" />
                      ) : (
                        <Mic className="h-3.5 w-3.5" />
                      )}
                      <span>{voiceOverMuted ? 'VO Bisu' : 'VO Aktif'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleClearVoiceOver}
                      title="Hapus file Voice Over"
                      aria-label="Hapus file Voice Over"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#8E94A6] transition-colors hover:bg-white/10 hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {voiceOverError && (
                <p className="mt-2 text-xs text-rose-400">{voiceOverError}</p>
              )}
            </div>
          </div>
        </div>

        {/* Right: Synchronized Scene Inspector, TTS Narration Script & Quick Jump */}
        <div className="flex flex-col gap-6 lg:col-span-6 xl:col-span-7">
          {/* Active Scene Detail Panel */}
          <div className="rounded-2xl border border-white/10 bg-[#12141D] p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-4">
              <div>
                <div className="flex items-center gap-2 text-xs text-[#9EA3B3] font-mono-tabular">
                  <span className="text-[#F6C453] font-medium">{activeScene.code}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeScene.timeRangeLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeScene.lighting}</span>
                </div>
                <h2 className="mt-1 text-xl font-semibold text-[#F4F3EE]">
                  {activeScene.title}
                </h2>
              </div>

              <span className="text-xs text-[#9EA3B3] font-mono-tabular">
                Frame {currentFrame} / {totalFrames}
              </span>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <p className="text-xs font-medium text-[#9EA3B3]">Lokasi &amp; Pencahayaan</p>
                <p className="mt-1 text-sm leading-relaxed text-[#E7E5DE]">
                  {activeScene.location}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-[#9EA3B3]">Kamera &amp; Komposisi</p>
                <p className="mt-1 text-sm leading-relaxed text-[#E7E5DE]">
                  {activeScene.camera}
                </p>
              </div>
            </div>

            <div className="mt-5">
              <p className="text-xs font-medium text-[#9EA3B3]">Aksi Visual &amp; Kontinuitas</p>
              <p className="mt-1 text-sm leading-relaxed text-[#D8D7D0]">
                {activeScene.visualAction}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-[#9EA3B3]">
                Kontinuitas: {activeScene.continuityNote}
              </p>
            </div>

            {/* Active Voice-Over & Dialogue Script + Copyable TTS Tags */}
            <div className="mt-5 border-t border-white/10 pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-medium text-[#9EA3B3]">Naskah Suara &amp; Dialog</p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopyScript('scene', activeScene.ttsScriptLine)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-[#D2D5E0] transition-colors hover:bg-white/10 hover:text-white whitespace-nowrap shrink-0"
                  >
                    {copiedScript === 'scene' ? (
                      <Check className="h-3 w-3 text-[#F6C453]" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    <span>{copiedScript === 'scene' ? 'Tersalin' : 'Salin Tag Adegan'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopyScript('all', FULL_TTS_NARRATION_SCRIPT)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#F6C453]/40 bg-[#F6C453]/10 px-2.5 py-1 text-[11px] font-medium text-[#F6C453] transition-colors hover:bg-[#F6C453]/20 whitespace-nowrap shrink-0"
                  >
                    {copiedScript === 'all' ? (
                      <Check className="h-3 w-3" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    <span>{copiedScript === 'all' ? 'Semua Tersalin' : 'Salin Semua Naskah VO'}</span>
                  </button>
                </div>
              </div>

              {activeScene.dialogs.length > 0 && (
                <div className="mt-2.5 space-y-2">
                  {activeScene.dialogs.map((d, i) => {
                    const active = currentTime >= d.start && currentTime <= d.end;
                    return (
                      <p
                        key={i}
                        className={`text-sm transition-colors ${
                          active ? 'font-medium text-[#F6C453]' : 'text-[#C6CAD6]'
                        }`}
                      >
                        <span className="font-semibold">{d.speaker}:</span> “{d.text}”
                      </p>
                    );
                  })}
                </div>
              )}

              <p
                className={`mt-2.5 font-editorial text-base italic leading-relaxed transition-colors ${
                  currentTime >= activeScene.narratorStart &&
                  currentTime <= activeScene.narratorEnd
                    ? 'text-[#FFF7DF]'
                    : 'text-[#B5BAC9]'
                }`}
              >
                “{activeScene.narratorText}”
              </p>

              <p className="mt-3 rounded-lg border border-white/10 bg-[#0B0D14] p-3 text-xs leading-relaxed text-[#C6CAD6] font-mono-tabular">
                {activeScene.ttsScriptLine}
              </p>

              <p className="mt-3 text-xs text-[#8E94A6]">
                Audio: {activeScene.audioCues}
              </p>
            </div>
          </div>

          {/* 12-Scene Quick Navigator List */}
          <div className="rounded-2xl border border-white/10 bg-[#12141D] p-5">
            <div className="mb-3.5 flex flex-wrap items-center justify-between gap-4">
              <h3 className="text-sm font-semibold text-[#F4F3EE]">
                Navigasi Cepat Adegan (01–12)
              </h3>
              <button
                type="button"
                onClick={startExport}
                disabled={exportState.active}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-[#F4F3EE] transition-colors hover:bg-white/10 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Download className="h-3.5 w-3.5 text-[#F6C453]" />
                <span>Ekspor Video 1080×1920 (.mp4)</span>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {STORYBOARD_SCENES.map((scene) => {
                const isActive = scene.id === activeScene.id;
                return (
                  <button
                    key={scene.id}
                    type="button"
                    onClick={() => {
                      handleSeek(scene.start);
                      onPlayingChange(true);
                    }}
                    className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-left transition-colors ${
                      isActive
                        ? 'border-[#F6C453]/60 bg-[#F6C453]/10 text-[#FFF8E6]'
                        : 'border-white/5 bg-white/[0.02] text-[#C6CAD6] hover:border-white/15 hover:bg-white/[0.05]'
                    }`}
                  >
                    <div className="min-w-0 pr-2">
                      <p className="truncate text-xs font-semibold">
                        {String(scene.id).padStart(2, '0')}. {scene.title}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-[#8E94A6]">
                        {scene.lighting}
                      </p>
                    </div>
                    <span className="shrink-0 text-[11px] font-mono-tabular text-[#9EA3B3]">
                      {scene.timeRangeLabel}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Export Progress, Verified MP4 Video Preview & Download */}
            {(exportState.active || exportState.result || exportState.error) && (
              <div className="mt-4 rounded-xl border border-white/10 bg-[#0B0D14] p-4">
                {exportState.active && (
                  <div>
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="font-medium text-[#F4F3EE]">
                        {exportState.stageLabel || 'Merender & mengodekan video MP4 1080×1920 @ 30 FPS...'}
                      </span>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-mono-tabular text-[#F6C453]">
                          {Math.round(exportState.progress * 100)}% ({formatTimecode(exportState.time)} / {formatTimecode(VIDEO_SPECS.duration)})
                        </span>
                        <button
                          type="button"
                          onClick={cancelExport}
                          aria-label="Batalkan ekspor"
                          className="text-[#9EA3B3] hover:text-white"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                    <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        style={{ width: `${exportState.progress * 100}%` }}
                        className="h-full bg-[#F6C453] transition-all duration-150"
                      />
                    </div>
                  </div>
                )}

                {exportState.result && !exportState.active && (
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                    <div className="mx-auto w-[170px] shrink-0 overflow-hidden rounded-lg border border-white/15 bg-black sm:mx-0">
                      <video
                        key={exportState.result.previewUrl}
                        src={exportState.result.previewUrl}
                        controls
                        playsInline
                        preload="metadata"
                        className="aspect-[9/16] w-full block object-contain"
                      />
                    </div>
                    <div className="flex flex-1 flex-col gap-3">
                      <div>
                        <p className="text-xs font-semibold text-[#F6C453]">
                          Pratinjau Hasil Ekspor .mp4 Siap Disimpan
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-[#D8D7D0]">
                          File MP4 terverifikasi (1080×1920 · 30 FPS · H.264
                          {exportState.result.hasAudio
                            ? ' + Audio AAC Stereo: Musik Horor, SFX & Voice Over'
                            : ' · tanpa trek audio'}
                          ). Putar video di samping untuk memastikan gambar, watermark, dan audio sudah sesuai.
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <a
                          href={exportState.result.downloadUrl}
                          download={exportState.result.filename}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#F6C453] px-3.5 py-2 text-xs font-semibold text-[#0B0D14] hover:bg-[#FFD36E] whitespace-nowrap shrink-0"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>Simpan Video Lengkap (.mp4)</span>
                        </a>
                      </div>
                    </div>
                  </div>
                )}

                {exportState.error && (
                  <p className="text-xs text-rose-400">{exportState.error}</p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

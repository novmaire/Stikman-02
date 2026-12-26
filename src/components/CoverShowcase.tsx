import React, { useEffect, useRef, useState } from 'react';
import { Check, Download, MessageSquare, Sparkles, Type } from 'lucide-react';
import { VIDEO_SPECS } from '../data/storyboard';
import { CoverVariant, renderCoverImage } from '../engine/renderer';

interface CoverPreset {
  id: CoverVariant;
  code: string;
  moodLabel: string;
  title: string;
  description: string;
}

const COVER_PRESETS: CoverPreset[] = [
  {
    id: 'snooze_0600',
    code: 'Sampul 01',
    moodLabel: '06:00 · Pagi Kamar',
    title: 'Lima Menit Lagi',
    description:
      'Naya mengantuk di kamar berdinding navy saat alarm 06:00 berbunyi — momen ikonik awal cerita.',
  },
  {
    id: 'panic_0715',
    code: 'Sampul 02',
    moodLabel: '07:15 · Terlambat',
    title: 'Kok Sudah Jam Tujuh?!',
    description:
      'Naya terkejut panik melihat jam 07:15 dengan selimut biru terlempar di atas kasur.',
  },
  {
    id: 'notif_0710',
    code: 'Sampul 03',
    moodLabel: 'Sore · Halte Bus',
    title: 'Yah, Ketinggalan Bus!',
    description:
      'Suasana sore hangat di halte bus kota saat bus melaju pergi meninggalkan Naya yang kelelahan.',
  },
];

export const CoverShowcase: React.FC = () => {
  const canvasRefs = useRef<Record<CoverVariant, HTMLCanvasElement | null>>({
    snooze_0600: null,
    panic_0715: null,
    notif_0710: null,
  });
  const [selectedVariant, setSelectedVariant] = useState<CoverVariant>('snooze_0600');
  const [showTitle, setShowTitle] = useState(true);
  const [showSpeechBubble, setShowSpeechBubble] = useState(true);
  const [showWatermark, setShowWatermark] = useState(true);
  const [previewUrls, setPreviewUrls] = useState<Partial<Record<CoverVariant, string>>>({});

  useEffect(() => {
    const paintAll = () => {
      const nextUrls: Partial<Record<CoverVariant, string>> = {};
      for (const preset of COVER_PRESETS) {
        const canvas = canvasRefs.current[preset.id];
        if (!canvas) continue;
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;

        renderCoverImage(ctx, {
          variant: preset.id,
          showTitle,
          showSpeechBubble,
          showWatermark,
        });

        try {
          nextUrls[preset.id] = canvas.toDataURL('image/png');
        } catch {
          // Keep canvas visible if serialization fails
        }
      }
      setPreviewUrls(nextUrls);
    };

    paintAll();
    if (document.fonts && document.fonts.ready) {
      void document.fonts.ready.then(paintAll);
    }
  }, [showTitle, showSpeechBubble, showWatermark]);

  const handleDownload = (variantId: CoverVariant, format: 'png' | 'jpeg') => {
    const canvas = canvasRefs.current[variantId];
    if (!canvas) return;
    const mime = format === 'png' ? 'image/png' : 'image/jpeg';
    const ext = format === 'png' ? 'png' : 'jpg';
    const filename = `sampul-lima-menit-lagi-9x16-${variantId}.${ext}`;

    canvas.toBlob(
      (blob) => {
        if (!blob) {
          const fallbackUrl = canvas.toDataURL(mime, 0.96);
          const a = document.createElement('a');
          a.href = fallbackUrl;
          a.download = filename;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          return;
        }
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
      },
      mime,
      0.96
    );
  };

  return (
    <section
      id="sampul"
      className="mx-auto max-w-7xl border-t border-white/10 px-6 py-16 lg:px-10"
    >
      <div className="mb-8 flex flex-col gap-5 border-b border-white/10 pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-[#F4F3EE]">
            Foto Sampul Video (9:16)
          </h2>
          <p className="mt-1 text-sm text-[#9EA3B3]">
            Tiga pilihan poster sampul 1080 × 1920 dengan rasio vertikal 9:16 yang sama persis dengan video.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowTitle((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              showTitle
                ? 'border-[#F6C453]/50 bg-[#F6C453]/10 text-[#F6C453]'
                : 'border-white/10 bg-white/5 text-[#8E94A6] hover:text-[#F4F3EE]'
            }`}
          >
            <Type className="h-3.5 w-3.5" />
            <span>Judul Poster</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSpeechBubble((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              showSpeechBubble
                ? 'border-[#F6C453]/50 bg-[#F6C453]/10 text-[#F6C453]'
                : 'border-white/10 bg-white/5 text-[#8E94A6] hover:text-[#F4F3EE]'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            <span>Balon Dialog</span>
          </button>

          <button
            type="button"
            onClick={() => setShowWatermark((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              showWatermark
                ? 'border-[#F6C453]/50 bg-[#F6C453]/10 text-[#F6C453]'
                : 'border-white/10 bg-white/5 text-[#8E94A6] hover:text-[#F4F3EE]'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Watermark @serasaanim</span>
          </button>
        </div>
      </div>

      {/* 3-Choice Simultaneous 9:16 Cover Gallery */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {COVER_PRESETS.map((preset) => {
          const isSelected = selectedVariant === preset.id;
          const imgSrc = previewUrls[preset.id];

          return (
            <div
              key={preset.id}
              className={`flex flex-col rounded-2xl border p-4 transition-colors ${
                isSelected
                  ? 'border-[#F6C453]/70 bg-[#141722]'
                  : 'border-white/10 bg-[#12141D] hover:border-white/25'
              }`}
            >
              <div className="mb-3 flex items-center justify-between text-xs font-mono-tabular">
                <span className={isSelected ? 'font-semibold text-[#F6C453]' : 'text-[#9EA3B3]'}>
                  {preset.code} · {preset.moodLabel}
                </span>
                <span className="text-[#8E94A6]">1080×1920</span>
              </div>

              <div
                onClick={() => setSelectedVariant(preset.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedVariant(preset.id);
                  }
                }}
                aria-label={`Pilih ${preset.code}: ${preset.title}`}
                className="relative aspect-[9/16] w-full cursor-pointer overflow-hidden rounded-xl border border-white/15 bg-[#07080D] shadow-lg"
              >
                <canvas
                  ref={(el) => {
                    canvasRefs.current[preset.id] = el;
                  }}
                  width={VIDEO_SPECS.width}
                  height={VIDEO_SPECS.height}
                  className="block h-full w-full object-contain"
                />
                {imgSrc && (
                  <img
                    src={imgSrc}
                    alt={`${preset.code} - ${preset.title} (9:16)`}
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 block h-full w-full object-contain"
                  />
                )}
              </div>

              <div className="mt-4 flex-1">
                <h3 className="text-base font-semibold text-[#F4F3EE]">
                  {preset.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#9EA3B3]">
                  {preset.description}
                </p>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/10 pt-3.5">
                <button
                  type="button"
                  onClick={() => setSelectedVariant(preset.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'bg-[#F6C453] text-[#0B0D14]'
                      : 'border border-white/15 bg-white/5 text-[#F4F3EE] hover:bg-white/10'
                  }`}
                >
                  {isSelected && <Check className="h-3.5 w-3.5" />}
                  <span>{isSelected ? 'Dipilih' : 'Pilih'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDownload(preset.id, 'png')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-[#F4F3EE] transition-colors hover:bg-white/10 whitespace-nowrap shrink-0"
                >
                  <Download className="h-3.5 w-3.5 text-[#F6C453]" />
                  <span>PNG</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDownload(preset.id, 'jpeg')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-[#F4F3EE] transition-colors hover:bg-white/10 whitespace-nowrap shrink-0"
                >
                  <Download className="h-3.5 w-3.5 text-[#F6C453]" />
                  <span>JPG</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

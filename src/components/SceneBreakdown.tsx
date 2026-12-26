import React, { useEffect, useRef } from 'react';
import { Play } from 'lucide-react';
import { STORYBOARD_SCENES, StoryboardScene } from '../data/storyboard';
import { renderSceneThumbnail } from '../engine/renderer';

interface SceneBreakdownProps {
  activeSceneId: number;
  onSelectScene: (scene: StoryboardScene) => void;
}

const SceneThumbnailCanvas: React.FC<{ sceneId: number }> = ({ sceneId }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (ref.current) {
      renderSceneThumbnail(ref.current, sceneId);
    }
  }, [sceneId]);

  return (
    <canvas
      ref={ref}
      width={270}
      height={480}
      className="h-full w-full block object-cover"
    />
  );
};

export const SceneBreakdown: React.FC<SceneBreakdownProps> = ({
  activeSceneId,
  onSelectScene,
}) => {
  return (
    <section
      id="adegan"
      className="mx-auto max-w-7xl border-t border-white/10 px-6 py-16 lg:px-10"
    >
      <div className="mb-10 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-[#F4F3EE]">
            Daftar Adegan Storyboard
          </h2>
          <p className="mt-1 text-sm text-[#9EA3B3]">
            Klik adegan mana saja untuk memutar animasi langsung dari titik waktu tersebut.
          </p>
        </div>
        <span className="text-xs text-[#9EA3B3] font-mono-tabular">
          8 Adegan · 00:00–01:03
        </span>
      </div>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {STORYBOARD_SCENES.map((scene) => {
          const isActive = scene.id === activeSceneId;
          return (
            <button
              key={scene.id}
              type="button"
              onClick={() => onSelectScene(scene)}
              className={`group flex flex-col overflow-hidden rounded-2xl border text-left transition-colors ${
                isActive
                  ? 'border-[#F6C453]/70 bg-[#151824]'
                  : 'border-white/10 bg-[#12141D] hover:border-white/25'
              }`}
            >
              {/* Rendered 9:16 Preview Frame */}
              <div className="relative aspect-[9/16] w-full overflow-hidden bg-[#07080D]">
                <SceneThumbnailCanvas sceneId={scene.id} />
                <div className="absolute inset-0 flex items-center justify-center bg-black/0 transition-colors group-hover:bg-black/30">
                  <span className="flex h-11 w-11 scale-90 items-center justify-center rounded-full bg-[#0E1018]/90 text-[#F6C453] opacity-0 shadow-md transition-all group-hover:scale-100 group-hover:opacity-100">
                    <Play className="ml-0.5 h-5 w-5 fill-current" />
                  </span>
                </div>
              </div>

              {/* Clean Unboxed Metadata & Summary */}
              <div className="flex flex-1 flex-col p-4">
                <div className="flex items-center justify-between gap-2 text-xs text-[#9EA3B3] font-mono-tabular">
                  <span className={isActive ? 'font-medium text-[#F6C453]' : ''}>
                    {String(scene.id).padStart(2, '0')}. {scene.code}
                  </span>
                  <span>{scene.timeRangeLabel}</span>
                </div>

                <h3 className="mt-1.5 text-base font-semibold text-[#F4F3EE]">
                  {scene.title}
                </h3>

                <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-[#B5BAC9]">
                  {scene.visualAction}
                </p>

                <p className="mt-auto pt-3 text-[11px] text-[#8E94A6]">
                  {scene.lighting} · {scene.location}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};

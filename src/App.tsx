import { useState } from 'react';
import { StoryboardScene, VIDEO_SPECS, getSceneAtTime } from './data/storyboard';
import { AnimationStage } from './components/AnimationStage';
import { CoverShowcase } from './components/CoverShowcase';
import { SceneBreakdown } from './components/SceneBreakdown';
import { VisualGuide } from './components/VisualGuide';
import { KarakterPreview } from './v2/KarakterPreview';
import { PakaianPreview } from './v2/PakaianPreview';
import { LingkunganPreview } from './v2/LingkunganPreview';
import { UjiAnimasiStage } from './v2/UjiAnimasiStage';
import { AppTabId } from './v2/types';

const NAV_TABS: { id: AppTabId; label: string }[] = [
  { id: 'karakter', label: 'Karakter' },
  { id: 'pakaian', label: 'Pakaian' },
  { id: 'lingkungan', label: 'Lingkungan' },
  { id: 'uji_animasi', label: 'Uji Animasi' },
  { id: 'episode', label: 'Episode' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTabId>('karakter');
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [exportTriggerCount] = useState(0);

  const activeScene = getSceneAtTime(currentTime);

  const handleSelectScene = (scene: StoryboardScene) => {
    setCurrentTime(scene.start);
    setIsPlaying(true);
    document.getElementById('pemutar')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handlePrimaryAction = () => {
    setActiveTab('episode');
    if (!isPlaying && currentTime >= VIDEO_SPECS.duration - 0.1) {
      setCurrentTime(0);
    }
    setIsPlaying((prev) => (activeTab === 'episode' ? !prev : true));
    requestAnimationFrame(() => {
      document.getElementById('pemutar')?.scrollIntoView({ behavior: 'smooth' });
    });
  };

  return (
    <div className="min-h-screen bg-[#090A0F] text-[#F4F3EE]">
      {/* Permanent compact horizontal navigation bar (black & gold, Safari iPhone safe) */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#090A0F]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2.5 sm:px-6 lg:gap-8 lg:px-8">
          <button
            type="button"
            onClick={() => setActiveTab('karakter')}
            className="font-editorial shrink-0 text-base font-semibold tracking-tight text-[#F4F3EE] whitespace-nowrap sm:text-lg"
          >
            SerasaAnim
          </button>

          <nav
            aria-label="Navigasi Visual Development"
            className="no-scrollbar flex min-w-0 flex-1 items-center gap-1 overflow-x-auto sm:justify-center sm:gap-2"
          >
            {NAV_TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    if (tab.id !== 'episode') setIsPlaying(false);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative min-h-[38px] shrink-0 px-2.5 text-xs font-medium transition-colors whitespace-nowrap sm:px-3 sm:text-sm ${
                    isActive
                      ? 'text-[#F6C453]'
                      : 'text-[#9EA3B3] hover:text-[#F4F3EE]'
                  }`}
                >
                  {tab.label}
                  {isActive && (
                    <span className="absolute inset-x-2 -bottom-[10px] h-[2px] bg-[#F6C453]" />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="hidden shrink-0 items-center sm:flex">
            <button
              type="button"
              onClick={handlePrimaryAction}
              className="rounded-lg bg-[#F6C453] px-3.5 py-2 text-xs font-semibold text-[#0B0D14] transition-colors hover:bg-[#FFD36E] whitespace-nowrap shrink-0"
            >
              {activeTab === 'episode' && isPlaying ? 'Jeda Episode' : 'Putar Episode'}
            </button>
          </div>
        </div>
      </header>

      {/* Active Preview renders immediately below the permanent top navigation */}
      <main className="min-h-[calc(100vh-110px)]">
        {activeTab === 'karakter' && <KarakterPreview />}
        {activeTab === 'pakaian' && <PakaianPreview />}
        {activeTab === 'lingkungan' && <LingkunganPreview />}
        {activeTab === 'uji_animasi' && <UjiAnimasiStage />}
        {activeTab === 'episode' && (
          <>
            <AnimationStage
              currentTime={currentTime}
              isPlaying={isPlaying}
              onTimeChange={setCurrentTime}
              onPlayingChange={setIsPlaying}
              exportTriggerCount={exportTriggerCount}
            />

            <SceneBreakdown
              activeSceneId={activeScene.id}
              onSelectScene={handleSelectScene}
            />

            <CoverShowcase />

            <VisualGuide />
          </>
        )}
      </main>

      <footer className="border-t border-white/10 py-6">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-2 px-4 text-xs text-[#8E94A6] sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <span>SerasaAnim · Visual Development V2</span>
          <span>@serasaanim · Termasuk Episode Lima Menit Lagi (01:03)</span>
        </div>
      </footer>
    </div>
  );
}

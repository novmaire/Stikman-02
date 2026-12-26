import React from 'react';
import { VISUAL_CONTINUITY_GUIDE } from '../data/storyboard';

export const VisualGuide: React.FC = () => {
  return (
    <section
      id="kontinuitas"
      className="mx-auto max-w-7xl border-t border-white/10 px-6 py-16 lg:px-10"
    >
      <div className="mb-10 max-w-2xl">
        <h2 className="text-2xl font-semibold tracking-tight text-[#F4F3EE]">
          Panduan Visual & Aturan Kontinuitas
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-[#9EA3B3]">
          Desain Naya berkaos oversized sage green, 3 suasana pencahayaan (pagi, sore hangat di halte, dan malam lampu tidur), tata letak kamar tetap, serta perubahan jam 06.00 → 06.05 → 07.15 → 05.45 → 07.10 dirender konsisten mengikuti storyboard Lima Menit Lagi.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {VISUAL_CONTINUITY_GUIDE.map((item) => (
          <div
            key={item.element}
            className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#12141D] p-6"
          >
            <div>
              <h3 className="text-base font-semibold text-[#F4F3EE]">
                {item.element}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#B5BAC9]">
                {item.rule}
              </p>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-4 border-t border-white/10 pt-4">
              {item.swatches.map((sw) => (
                <div key={sw.label} className="flex items-center gap-2">
                  <span
                    style={{ backgroundColor: sw.color }}
                    className="h-4 w-4 rounded-sm border border-white/25"
                    aria-hidden="true"
                  />
                  <span className="text-xs text-[#C6CAD6]">{sw.label}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};

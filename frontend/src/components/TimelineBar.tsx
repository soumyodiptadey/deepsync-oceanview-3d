import React from 'react';
import { CalendarDays, Pause, Play } from 'lucide-react';

interface TimelineBarProps {
  days: string[];
  activeStepIndex: number;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onSelectStep: (stepIndex: number) => void;
}

export default function TimelineBar({
  days,
  activeStepIndex,
  isPlaying,
  onTogglePlay,
  onSelectStep
}: TimelineBarProps) {
  const trackRef = React.useRef<HTMLDivElement>(null);
  const count = Math.max(1, days.length);
  const progressPct = count > 1 ? (activeStepIndex / (count - 1)) * 100 : 100;
  const markerPosition = (index: number) => (count > 1 ? `${(index / (count - 1)) * 100}%` : '50%');

  const handleClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!trackRef.current || count <= 1) return;
    const rect = trackRef.current.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const idx = Math.round(ratio * (count - 1));
    onSelectStep(idx);
  };

  return (
    <div className="ocean-panel flex h-[92px] shrink-0 items-center gap-4 rounded-2xl px-4 py-3">
      <button
        aria-label={isPlaying ? 'Pause timeline' : 'Play timeline'}
        onClick={onTogglePlay}
        className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-sky-400 to-cyan-500 text-white shadow-lg shadow-sky-500/20"
      >
        {isPlaying ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" />}
      </button>
      <div className="min-w-0 flex-1">
        <div className="mb-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CalendarDays size={12} className="text-sky-400" />
            <span className="text-[8px] font-bold tracking-[0.16em] text-slate-500">
              TEMPORAL NAVIGATION · SLICE T-{count - 1 - activeStepIndex}
            </span>
          </div>
          <span className="rounded-md border border-sky-400/15 bg-sky-400/[0.07] px-2 py-0.5 font-mono text-[8px] text-sky-300">
            {days[activeStepIndex] ?? 'Latest'}
          </span>
        </div>
        <div className="relative">
          <div className="mb-1.5 flex justify-between text-[8px]">
            {days.map((day, index) => (
              <button
                key={`${day}-${index}`}
                onClick={() => onSelectStep(index)}
                className={
                  index === activeStepIndex
                    ? 'font-semibold text-cyan-200'
                    : 'text-slate-600 hover:text-slate-300'
                }
              >
                {day}
              </button>
            ))}
          </div>
          <div ref={trackRef} onClick={handleClick} className="group relative h-2 cursor-pointer rounded-full bg-slate-950/70">
            <div
              className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-indigo-500 via-sky-400 to-cyan-300 shadow-[0_0_14px_rgba(34,211,238,0.25)] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
            {days.map((day, index) => (
              <span
                key={`${day}-dot-${index}`}
                className="absolute top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/70"
                style={{ left: markerPosition(index) }}
              />
            ))}
            <span
              className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-cyan-300 bg-white shadow-[0_0_16px_rgba(34,211,238,0.7)] transition-all duration-300"
              style={{ left: `${progressPct}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

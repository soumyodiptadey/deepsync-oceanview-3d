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
    onSelectStep(Math.round(ratio * (count - 1)));
  };

  return (
    <div className="ios-glass pointer-events-auto flex h-[70px] shrink-0 items-center gap-3.5 rounded-[26px] px-4 py-2">
      <button
        aria-label={isPlaying ? 'Pause timeline' : 'Play timeline'}
        onClick={onTogglePlay}
        className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ios-blue text-white shadow-[0_4px_16px_rgba(10,132,255,0.45)]"
      >
        {isPlaying ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" />}
      </button>
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <CalendarDays size={12} className="text-ios-cyan" />
            <span className="text-[10px] font-semibold tracking-tight text-slate-300">
              Temporal Slice · T-{count - 1 - activeStepIndex}
            </span>
          </div>
          <span className="rounded-full bg-white/12 px-2.5 py-0.5 font-mono text-[9px] font-medium text-ios-cyan">
            {days[activeStepIndex] ?? 'Latest'}
          </span>
        </div>
        <div className="relative px-2">
          <div className="mb-1 flex justify-between text-[9px]">
            {days.map((day, index) => {
              const shortDay = day.length === 10 && day[4] === '-' ? day.slice(5) : day;
              return (
                <button
                  key={`${day}-${index}`}
                  onClick={() => onSelectStep(index)}
                  className={
                    index === activeStepIndex ? 'font-semibold text-white' : 'text-slate-500 hover:text-slate-300'
                  }
                >
                  <span className="sm:hidden">{shortDay}</span>
                  <span className="hidden sm:inline">{day}</span>
                </button>
              );
            })}
          </div>
          <div ref={trackRef} onClick={handleClick} className="relative h-2 cursor-pointer rounded-full bg-white/12">
            <div
              className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-ios-indigo via-ios-blue to-ios-cyan transition-all duration-300"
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
              className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_2px_8px_rgba(0,0,0,0.5)] transition-all duration-300"
              style={{ left: `${progressPct}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

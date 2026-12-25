import { Volume2, VolumeX, X, RotateCcw } from 'lucide-react';
import { Difficulty, GameSettings } from '../types/game';
import { soundEngine } from '../utils/audio';

interface SettingsModalProps {
  settings: GameSettings;
  onUpdate: (next: GameSettings) => void;
  onClose: () => void;
  onResetProgress: () => void;
}

export function SettingsModal({ settings, onUpdate, onClose, onResetProgress }: SettingsModalProps) {
  const difficulties: { id: Difficulty; label: string; desc: string }[] = [
    { id: 'story', label: 'Story', desc: 'Slower battery drain and forgiving patrol speed.' },
    { id: 'normal', label: 'Normal', desc: 'Balanced stealth tension and stamina pacing.' },
    { id: 'nightmare', label: 'Nightmare', desc: 'Heightened hearing, rapid drain, darker shadows.' },
  ];

  const snowOptions: { id: GameSettings['snowIntensity']; label: string }[] = [
    { id: 'low', label: 'Light' },
    { id: 'normal', label: 'Normal' },
    { id: 'blizzard', label: 'Blizzard' },
  ];

  const handleToggleAudio = () => {
    const nextEnabled = !settings.audioEnabled;
    onUpdate({ ...settings, audioEnabled: nextEnabled });
    soundEngine.configure(nextEnabled, settings.volume);
    if (nextEnabled) {
      soundEngine.startAmbience();
      soundEngine.playClick();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#000000]/80 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <article className="screen-enter w-full max-w-lg flex flex-col gap-5 p-6 rounded-sm bg-[#181C22] border border-[#44474E]">
        <header className="flex items-center justify-between gap-3 border-b border-[#44474E]/60 pb-3">
          <div>
            <h2 id="settings-title" className="font-headline text-2xl font-semibold text-[#DFE2EB]">
              Configuration
            </h2>
            <p className="font-label text-xs font-semibold text-[#EEC068] tracking-widest mt-0.5">
              Audio, Atmosphere & Difficulty
            </p>
          </div>
          <button
            type="button"
            aria-label="Close settings"
            onClick={onClose}
            className="inline-flex items-center justify-center w-10 h-10 rounded-sm bg-[#1C2026] text-[#DFE2EB] border border-[#44474E] hover:border-[#EEC068] hover:text-[#EEC068] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <div className="flex flex-col gap-5">
          {/* Audio Toggle & Volume */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {settings.audioEnabled ? (
                  <Volume2 className="w-4 h-4 text-[#EEC068]" />
                ) : (
                  <VolumeX className="w-4 h-4 text-[#8E9099]" />
                )}
                <span className="font-body text-sm text-[#DFE2EB]">Ambient & Effect Audio</span>
              </div>
              <button
                type="button"
                onClick={handleToggleAudio}
                className={`px-3 py-1.5 rounded-sm font-label text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                  settings.audioEnabled
                    ? 'bg-[#EEC068] text-[#412D00] border-[#EEC068]'
                    : 'bg-[#1C2026] text-[#C4C6CF] border-[#44474E] hover:border-[#EEC068]'
                }`}
              >
                {settings.audioEnabled ? 'Enabled' : 'Muted'}
              </button>
            </div>

            <div className="flex items-center gap-3">
              <label htmlFor="volume-range" className="text-xs text-[#C4C6CF] w-20 shrink-0">
                Volume
              </label>
              <input
                id="volume-range"
                type="range"
                min={0}
                max={100}
                value={settings.volume}
                disabled={!settings.audioEnabled}
                onChange={(e) => {
                  const vol = Number(e.target.value);
                  onUpdate({ ...settings, volume: vol });
                  soundEngine.configure(settings.audioEnabled, vol);
                }}
                className="flex-1 accent-[#EEC068] disabled:opacity-40 cursor-pointer"
              />
              <span className="font-mono text-xs text-[#EEC068] tabular-nums w-9 text-right">
                {settings.volume}%
              </span>
            </div>
          </div>

          {/* Difficulty */}
          <div className="flex flex-col gap-2">
            <span className="font-label text-xs font-semibold text-[#C4C6CF] tracking-wider">
              Difficulty
            </span>
            <div className="grid grid-cols-3 gap-2">
              {difficulties.map((d) => {
                const active = settings.difficulty === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onUpdate({ ...settings, difficulty: d.id });
                    }}
                    className={`px-3 py-2 rounded-sm border font-label text-xs font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#EEC068] text-[#412D00] border-[#EEC068]'
                        : 'bg-[#1C2026] text-[#C4C6CF] border-[#44474E] hover:border-[#EEC068] hover:text-[#DFE2EB]'
                    }`}
                  >
                    {d.label}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-[#8E9099]">
              {difficulties.find((d) => d.id === settings.difficulty)?.desc}
            </p>
          </div>

          {/* Snowfall Density */}
          <div className="flex items-center justify-between gap-4">
            <span className="font-label text-xs font-semibold text-[#C4C6CF] tracking-wider">
              Snowfall Density
            </span>
            <div className="flex items-center gap-1 p-1 rounded-sm bg-[#0A0E14] border border-[#44474E]/60">
              {snowOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onUpdate({ ...settings, snowIntensity: opt.id });
                  }}
                  className={`px-3 py-1 rounded-sm text-xs font-medium transition-colors whitespace-nowrap ${
                    settings.snowIntensity === opt.id
                      ? 'bg-[#1D3557] text-[#B0C7F1]'
                      : 'text-[#8E9099] hover:text-[#DFE2EB]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Flashlight Pointer Tracking */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <span className="font-body text-sm text-[#DFE2EB] block">Interactive Flashlight Beam</span>
              <span className="text-xs text-[#8E9099]">
                Beam follows pointer movement inside the Gothic Church
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onUpdate({ ...settings, flashlightTracking: !settings.flashlightTracking });
              }}
              className={`px-3 py-1.5 rounded-sm font-label text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                settings.flashlightTracking
                  ? 'bg-[#1D3557] text-[#B0C7F1] border-[#B0C7F1]/50'
                  : 'bg-[#1C2026] text-[#C4C6CF] border-[#44474E]'
              }`}
            >
              {settings.flashlightTracking ? 'On' : 'Fixed'}
            </button>
          </div>
        </div>

        <footer className="flex items-center justify-between gap-3 pt-4 border-t border-[#44474E]/60">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onResetProgress();
            }}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-sm bg-[#6F030E]/70 text-[#FD706B] border border-[#FFB4AB]/40 text-xs font-semibold hover:bg-[#93000A] hover:text-[#FFDAD6] transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Save</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2 rounded-sm bg-[#EEC068] text-[#412D00] font-label text-sm font-semibold hover:bg-[#F9CA71] transition-colors whitespace-nowrap"
          >
            Done
          </button>
        </footer>
      </article>
    </div>
  );
}

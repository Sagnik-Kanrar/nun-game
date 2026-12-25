import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Compass, Route } from 'lucide-react';
import { ASSETS, ZONES } from '../data/gameData';
import { SaveProgress, ZoneId, ZoneStatus } from '../types/game';
import { soundEngine } from '../utils/audio';

interface EscapeMapViewProps {
  progress: SaveProgress;
  onBack: () => void;
  onEnterZone: (zoneId: ZoneId, chapterId: number) => void;
}

export function EscapeMapView({ progress, onBack, onEnterZone }: EscapeMapViewProps) {
  const [selectedZoneId, setSelectedZoneId] = useState<ZoneId>(progress.activeZone || 'church');
  const [routeVisible, setRouteVisible] = useState(true);

  const getZoneStatus = (zoneId: ZoneId): ZoneStatus => {
    if (zoneId === 'crypt') return 'final';
    if (progress.clearedZones.includes(zoneId)) return 'cleared';
    if (zoneId === progress.activeZone) return 'active';
    return 'locked';
  };

  const selectedZone = useMemo(
    () => ZONES.find((z) => z.id === selectedZoneId) || ZONES[3],
    [selectedZoneId]
  );

  const activeStatus = getZoneStatus(selectedZone.id);

  const statusMeta: Record<
    ZoneStatus,
    { label: string; short: string; badgeClass: string; listTextClass: string }
  > = {
    cleared: {
      label: 'Cleared',
      short: 'Cleared',
      badgeClass: 'bg-[#1D3557] text-[#B0C7F1] border-[#B0C7F1]/40',
      listTextClass: 'text-[#B0C7F1]',
    },
    active: {
      label: 'Active Zone',
      short: 'Active',
      badgeClass: 'bg-[#755400] text-[#F9CA71] border-[#EEC068]/40',
      listTextClass: 'text-[#EEC068]',
    },
    locked: {
      label: 'Locked',
      short: 'Locked',
      badgeClass: 'bg-[#262A31] text-[#C4C6CF] border-[#44474E]',
      listTextClass: 'text-[#8E9099]',
    },
    final: {
      label: 'Final Escape',
      short: 'Exit',
      badgeClass: 'bg-[#93000A] text-[#FFDAD6] border-[#FFB4AB]/40',
      listTextClass: 'text-[#FFB3AE]',
    },
  };

  const polylinePoints = ZONES.map((z) => `${z.svgX},${z.svgY}`).join(' ');
  const clearedCount = String(progress.clearedZones.length).padStart(2, '0');

  return (
    <div className="screen-enter relative min-h-screen w-full flex flex-col bg-[#0A0E14] overflow-hidden">
      {/* Subtle Atmospheric Backdrop */}
      <img
        src={ASSETS.mainMenuChurch}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover object-center opacity-15 pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-[#0A0E14]/95 via-[#0A0E14]/85 to-[#0A0E14]/95 pointer-events-none"
      />

      {/* Top Navigation Header */}
      <header className="relative z-10 flex flex-wrap items-center justify-between gap-4 px-4 md:px-8 py-5 border-b border-[#44474E]/50">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onBack();
            }}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-sm bg-[#181C22]/90 text-[#DFE2EB] border border-[#44474E] transition-colors hover:border-[#EEC068] hover:text-[#EEC068] whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="font-label text-xs font-semibold tracking-wider">Back</span>
          </button>

          <div className="flex flex-col">
            <h1 className="font-display text-2xl sm:text-3xl md:text-4xl font-bold text-[#DFE2EB] tracking-wider">
              Escape Map
            </h1>
            <p className="font-label text-xs font-semibold text-[#EEC068] tracking-[0.16em]">
              St. Jude Parish · Full Escape Route
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setRouteVisible((prev) => !prev);
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-sm border transition-colors whitespace-nowrap shrink-0 ${
              routeVisible
                ? 'bg-[#EEC068] text-[#412D00] border-[#EEC068] hover:bg-[#F9CA71]'
                : 'bg-[#181C22] text-[#DFE2EB] border-[#44474E] hover:border-[#EEC068]'
            }`}
          >
            <Route className="w-4 h-4" />
            <span className="font-label text-xs font-semibold tracking-wider">
              {routeVisible ? 'Route: Visible' : 'Route: Hidden'}
            </span>
          </button>

          <div className="flex items-center gap-2 px-4 py-2 rounded-sm bg-[#0A0E14]/85 border border-[#44474E]/60">
            <Compass className="w-4 h-4 text-[#EEC068]" />
            <span className="font-mono text-xs text-[#DFE2EB] tabular-nums whitespace-nowrap">
              {clearedCount} / 07 Zones
            </span>
          </div>
        </div>
      </header>

      {/* Main Map + Zone Dossier Grid */}
      <main className="relative z-10 flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 px-4 md:px-8 py-6 max-w-7xl w-full mx-auto items-start">
        {/* Left 8 Cols: Interactive Parish Map & Legend */}
        <section aria-label="Interactive Parish Escape Map" className="lg:col-span-8 flex flex-col gap-4">
          <div className="relative w-full aspect-[16/10] sm:aspect-[16/9] rounded-sm overflow-hidden border border-[#44474E] bg-[#0A0E14]">
            <img
              src={ASSETS.mapParish}
              alt="Top-down cartographic map of the haunted Christmas village, Gothic church, orphanage, mansion, frozen forest, and underground crypt"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center"
            />
            <div aria-hidden="true" className="absolute inset-0 bg-[#0A0E14]/20 pointer-events-none" />

            {/* Escape Route SVG Overlay */}
            {routeVisible && (
              <svg
                viewBox="0 0 1000 562"
                preserveAspectRatio="none"
                aria-hidden="true"
                className="absolute inset-0 w-full h-full pointer-events-none"
              >
                <polyline
                  points={polylinePoints}
                  fill="none"
                  stroke="#0A0E14"
                  strokeWidth="6"
                  strokeOpacity="0.65"
                />
                <polyline
                  points={polylinePoints}
                  fill="none"
                  stroke="#EEC068"
                  strokeWidth="3"
                  strokeDasharray="10 8"
                  strokeOpacity="0.92"
                  className="route-flow"
                />
              </svg>
            )}

            {/* 7 Interactive Zone Pins aligned with generated illustration */}
            {ZONES.map((z) => {
              const isSelected = z.id === selectedZoneId;
              const status = getZoneStatus(z.id);

              let pinClass =
                'bg-[#0A0E14]/95 border-[#44474E] text-[#C4C6CF] hover:border-[#EEC068] hover:text-[#DFE2EB]';
              if (isSelected) {
                pinClass =
                  'bg-[#EEC068] text-[#412D00] border-[#EEC068] shadow-[0_0_20px_rgba(238,192,104,0.45)] z-20';
              } else if (status === 'cleared') {
                pinClass =
                  'bg-[#0A0E14]/95 border-[#B0C7F1] text-[#B0C7F1] hover:border-[#EEC068]';
              } else if (status === 'final') {
                pinClass =
                  'bg-[#93000A]/95 border-[#FFB4AB]/70 text-[#FFDAD6] hover:border-[#EEC068]';
              } else if (status === 'active') {
                pinClass =
                  'bg-[#181C22]/95 border-[#EEC068] text-[#EEC068] hover:bg-[#755400]';
              }

              return (
                <button
                  key={z.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setSelectedZoneId(z.id);
                  }}
                  style={{ left: `${z.leftPct}%`, top: `${z.topPct}%` }}
                  className={`-translate-x-1/2 -translate-y-1/2 absolute inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-sm border transition-all duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B0C7F1] whitespace-nowrap ${pinClass}`}
                >
                  <span className="font-mono text-xs tabular-nums">{z.number}</span>
                  <span className="hidden sm:inline font-label text-[11px] font-semibold tracking-wider">
                    {z.shortLabel}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Map Legend Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-3 rounded-sm bg-[#181C22]/90 border border-[#44474E]/70">
            <div className="flex flex-wrap items-center gap-5 text-xs">
              <span className="inline-flex items-center gap-2 text-[#DFE2EB]">
                <span className="w-2.5 h-2.5 rounded-full bg-[#EEC068]" aria-hidden="true" />
                Active Objective
              </span>
              <span className="inline-flex items-center gap-2 text-[#C4C6CF]">
                <span className="w-2.5 h-2.5 rounded-full bg-[#B0C7F1]" aria-hidden="true" />
                Cleared
              </span>
              <span className="inline-flex items-center gap-2 text-[#C4C6CF]">
                <span className="w-2.5 h-2.5 rounded-full bg-[#8E9099]" aria-hidden="true" />
                Locked
              </span>
              <span className="inline-flex items-center gap-2 text-[#FFB3AE]">
                <span className="w-2.5 h-2.5 rounded-full bg-[#FFB4AB]" aria-hidden="true" />
                Final Escape
              </span>
            </div>
            <span className="font-mono text-xs text-[#8E9099]">Select a pin to inspect</span>
          </div>
        </section>

        {/* Right 4 Cols: Selected Zone Dossier & Escape Sequence */}
        <aside aria-label="Zone Details and Escape Sequence" className="lg:col-span-4 flex flex-col gap-4">
          {/* Selected Zone Card */}
          <article className="flex flex-col gap-4 p-6 rounded-sm bg-[#181C22]/95 border border-[#44474E]">
            <header className="flex flex-col gap-1.5 border-b border-[#44474E]/50 pb-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs text-[#EEC068] tabular-nums">
                  {selectedZone.stepLabel}
                </span>
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-sm border font-label text-[11px] font-semibold ${statusMeta[activeStatus].badgeClass}`}
                >
                  {statusMeta[activeStatus].label}
                </span>
              </div>
              <h2 className="font-headline text-2xl font-semibold text-[#DFE2EB]">
                {selectedZone.title}
              </h2>
              <p className="font-label text-xs font-semibold text-[#FFB3AE] tracking-wider">
                {selectedZone.threat}
              </p>
            </header>

            <p className="font-body text-sm text-[#C4C6CF] leading-relaxed">
              {selectedZone.desc}
            </p>

            <div className="flex flex-col gap-1 p-3 rounded-sm bg-[#0A0E14]/90 border border-[#44474E]/60">
              <span className="font-label text-[11px] font-semibold text-[#8E9099] tracking-wider">
                Key Items & Secrets
              </span>
              <p className="font-body text-sm text-[#DFE2EB]">{selectedZone.items}</p>
            </div>

            <div className="flex flex-col gap-1 p-3 rounded-sm bg-[#0A0E14]/90 border border-[#EEC068]/40">
              <span className="font-label text-[11px] font-semibold text-[#EEC068] tracking-wider">
                Next Escape Link
              </span>
              <p className="font-body text-sm text-[#C4C6CF]">{selectedZone.next}</p>
            </div>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onEnterZone(selectedZone.id, selectedZone.chapterId);
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-sm bg-[#EEC068] text-[#412D00] font-label text-sm font-semibold hover:bg-[#F9CA71] transition-colors"
            >
              <span>
                {activeStatus === 'locked'
                  ? 'Preview Zone'
                  : activeStatus === 'final'
                    ? 'Enter Final Crypt'
                    : 'Enter Zone'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </article>

          {/* Compact 7-Zone Escape Sequence List */}
          <div className="flex flex-col gap-1 p-4 rounded-sm bg-[#0A0E14]/90 border border-[#44474E]/70">
            <span className="font-label text-[11px] font-semibold text-[#8E9099] tracking-wider mb-1 px-2">
              Escape Sequence
            </span>
            <div className="grid grid-cols-1 gap-0.5">
              {ZONES.map((z) => {
                const st = getZoneStatus(z.id);
                const isSelected = z.id === selectedZoneId;
                return (
                  <button
                    key={z.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setSelectedZoneId(z.id);
                    }}
                    className={`flex items-center justify-between px-2.5 py-2 rounded-sm text-left transition-colors ${
                      isSelected ? 'bg-[#1C2026]' : 'hover:bg-[#181C22]'
                    }`}
                  >
                    <span
                      className={`font-body text-sm ${
                        isSelected
                          ? 'text-[#EEC068]'
                          : st === 'final'
                            ? 'text-[#FFB3AE]'
                            : 'text-[#C4C6CF]'
                      }`}
                    >
                      {z.number}. {z.shortLabel}
                    </span>
                    <span
                      className={`font-label text-[11px] font-semibold tracking-wider ${statusMeta[st].listTextClass}`}
                    >
                      {statusMeta[st].short}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
}

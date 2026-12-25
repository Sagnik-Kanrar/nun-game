import { HauntedMansionMap } from '../mansionMap/HauntedMansionMap';
import { SaveProgress, ZoneId } from '../types/game';

interface EscapeMapViewProps {
  progress: SaveProgress;
  onBack: () => void;
  onEnterZone: (zoneId: ZoneId, chapterId: number) => void;
}

export function EscapeMapView({ onBack, onEnterZone }: EscapeMapViewProps) {
  return (
    <HauntedMansionMap
      onClose={onBack}
      onEnterGame={() => onEnterZone('mansion', 3)}
    />
  );
}

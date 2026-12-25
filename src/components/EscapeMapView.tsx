import { HauntedMansionMap } from '../mansionMap/HauntedMansionMap';
import { SaveProgress, ZoneId } from '../types/game';

interface EscapeMapViewProps {
  progress: SaveProgress;
  onBack: () => void;
  onEnterZone: (zoneId: ZoneId, chapterId: number, mapId?: string) => void;
}

export function EscapeMapView({ progress, onBack, onEnterZone }: EscapeMapViewProps) {
  return (
    <HauntedMansionMap
      progress={progress}
      onClose={onBack}
      onSelectLevel={(zoneId, chapterId, mapId) => onEnterZone(zoneId, chapterId, mapId)}
    />
  );
}

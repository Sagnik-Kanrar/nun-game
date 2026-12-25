import { FLAGSHIP_MAPS } from './flagshipMaps';
import { generateMapVariations } from './mapGenerator';
import type { EscapeMapDef } from '../types/map';

export const ALL_MAPS: EscapeMapDef[] = [...FLAGSHIP_MAPS, ...generateMapVariations()];

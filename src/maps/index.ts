import { HAUNTED_CONVENT_MAP } from './conventMap';
import { FLAGSHIP_MAPS } from './flagshipMaps';
import { generateMapVariations } from './mapGenerator';
import type { EscapeMapDef } from '../types/map';

export const ALL_MAPS: EscapeMapDef[] = [HAUNTED_CONVENT_MAP, ...FLAGSHIP_MAPS, ...generateMapVariations()];

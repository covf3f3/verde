/** The sound preview page (tools/sfx/preview.mjs): every battle and spell sound, one button each. */
import { TAKES, acornLands, hitSound, moveSound, spellSound, swingSound, warmSounds } from '../../src/game/sfx';
import { hornToot, useAudio } from '../../src/game/sound';
import { UNITS, UNIT_SOUNDS, type UnitId } from '../../src/game/army';

const ids = (Object.keys(UNITS) as UnitId[]).filter((id) => !UNITS[id].item);
(window as unknown as Record<string, unknown>).VERDE_SFX = {
  TAKES, UNIT_SOUNDS, acornLands, hitSound, moveSound, spellSound, swingSound, warmSounds, hornToot, useAudio,
  units: ids.map((id) => ({ id, name: UNITS[id].name, flies: !!UNITS[id].flies, ranged: !!UNITS[id].ranged, ...UNIT_SOUNDS[id] })),
};

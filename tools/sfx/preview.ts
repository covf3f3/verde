/** The sound preview page (tools/sfx/preview.mjs): every battle and spell sound, one button each. */
import { TAKES, acornLands, hitSound, moveSound, spellSound, swingSound, warmSounds } from '../../src/game/sfx';
import { hornToot, useAudio } from '../../src/game/sound';
import { UNITS, UNIT_SOUNDS, type UnitId } from '../../src/game/army';

const ids = (Object.keys(UNITS) as UnitId[]).filter((id) => !UNITS[id].item);
/** Whether this browser can really play a clip, so the page says so instead of staying silent (12/27). */
async function canPlay(name: string): Promise<boolean> {
  try {
    const src = (window as unknown as { VERDE_ART: { sfx: Record<string, string> } }).VERDE_ART.sfx[name], bin = atob(src.slice(src.indexOf(',') + 1));
    return (await new OfflineAudioContext(1, 48000, 48000).decodeAudioData(Uint8Array.from(bin, (c) => c.charCodeAt(0)).buffer)).duration > 0.01;
  } catch { return false; }
}
(window as unknown as Record<string, unknown>).VERDE_SFX = {
  canPlay,
  TAKES, UNIT_SOUNDS, acornLands, hitSound, moveSound, spellSound, swingSound, warmSounds, hornToot, useAudio,
  units: ids.map((id) => ({ id, name: UNITS[id].name, flies: !!UNITS[id].flies, ranged: !!UNITS[id].ranged, ...UNIT_SOUNDS[id] })),
};

/** Verde · art. The build embeds art/rulers (data URIs) as window.VERDE_ART, so the game opens offline. */
import { h } from './dom';
import { say, stop, type Role, type SpeakHooks } from './speech';

interface RulerArt { portrait: string; mouth: { src: string; x: number; y: number; w: number; h: number } }
interface Art { size: [number, number]; rulers: Record<string, RulerArt>; court?: Record<string, string> }

declare global { interface Window { VERDE_ART?: Art } }

export function art(): Art {
  return window.VERDE_ART || { size: [548, 500], rulers: {} };
}

export interface Portrait { el: HTMLElement; speak(text: string, hooks?: SpeakHooks, role?: Role): void }

/**
 * A ruler portrait that can talk: the mouth patch shows for a moment on each spoken word.
 * Voices that send no word events still get a steady flap while they speak.
 */
export function portrait(id: string, width: number, extra = ''): Portrait {
  const a = art(), r = a.rulers[id];
  const [W, H] = a.size, s = width / W;
  const mouth = r ? h('img', { class: 'mouth', src: r.mouth.src, alt: '', style: `left:${r.mouth.x * s}px;top:${r.mouth.y * s}px;width:${r.mouth.w * s}px;height:${r.mouth.h * s}px` }) : null;
  if (mouth) mouth.hidden = true;
  const el = h('div', { class: `portrait ${extra}`, style: `width:${width}px;height:${H * s}px` },
    r ? h('img', { src: r.portrait, alt: 'Ruler portrait', draggable: 'false' }) : h('div', { class: 'portrait-missing' }, '👑'), mouth);
  let close = 0, flap = 0, gotWord = false;
  const open = (ms: number) => {
    if (!mouth) return;
    mouth.hidden = false;
    clearTimeout(close);
    close = window.setTimeout(() => { mouth.hidden = true; }, ms);
  };
  return {
    el,
    speak(text, hooks = {}, role: Role = 'narrator') {
      clearInterval(flap);
      gotWord = false;
      say(text, {
        onStart: () => {
          hooks.onStart?.();
          flap = window.setInterval(() => { if (!gotWord) open(140); }, 260);
        },
        onWord: (chars) => { gotWord = true; open(Math.min(260, 90 + chars * 25)); hooks.onWord?.(chars); },
        onEnd: () => { clearInterval(flap); if (mouth) mouth.hidden = true; hooks.onEnd?.(); },
      }, role);
    },
  };
}

/** An advisor's portrait (art/court). Advisors don't have talking mouths yet; the reader voices their lines. */
export function courtPortrait(id: string, width: number, alt: string): HTMLElement {
  const src = art().court?.[id];
  return h('div', { class: 'court', style: `width:${width}px` },
    src ? h('img', { src, alt, draggable: 'false' }) : h('div', { class: 'portrait-missing', style: `height:${width}px` }, '🧑'));
}

export { stop as stopSpeaking };

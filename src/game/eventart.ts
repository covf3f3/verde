/**
 * Verde · the events' pictures (M2p) [Sean 12/22]: "Getting different pictures rather than the same math
 * screen as usual increases the novelty and thus curiosity for the player."
 *
 * Sean paints two for each event (tools/art/process_events.py): what happens (1), and how it turns out
 * well (2), from the same spot, so one can fade into the other. They load like the music, from jsDelivr
 * pinned to EVENTS_REF, and never ride in the game file. Tomorrow's event is known today (nextDay in
 * events.ts gives the same answer End Day will), so its pictures load ahead and open at once.
 * An event with no pictures, or with no connection, keeps the card with its advisor.
 */
import { cdnUrl, hosts } from './cdn';

/** The commit that holds play/events/. New pictures: commit them first, then point this at that commit. */
export const EVENTS_REF = '5dfe619579661c3840b3a418f1d921cc5e74b382';

export type Moment = 1 | 2;
/** The painted events. `at`: where the tall middle part beside the problem comes from (0 left to 100 right). The words say what each picture shows. */
export const PAINTED: Record<string, { at: number; shows: [string, string] }> = {
  bumper: { at: 52, shows: ['A rabbit farmer tries to hug a pumpkin as big as a cottage. A bee naps on a giant cabbage.', 'The rabbit farmer rides on a wagon piled high with giant vegetables. Bees and squirrels cheer.'] },
  caravan: { at: 50, shows: ['A proud camel in a flower crown carries a tall, wobbly tower of logs, planks and stone. A bluebird sits on the very top.', 'The camel kneels beside a stack of logs and stone tied with a ribbon. Rusty hugs the camel.'] },
  mice: { at: 54, shows: ['Mice hold a fancy dinner party on a stack of cheese wheels. BB peeks around the pantry door, mouth wide open.', 'The mice march out of the pantry with tiny suitcases. BB waves goodbye with a handkerchief.'] },
  sniffles: { at: 42, shows: ['A rabbit builder sneezes so hard that hats and laundry fly away. Bees and hedgehogs doze in blankets.', 'BB pours tea from a teapot as big as a barrel. The rabbit builder flexes, and everyone holds up a warm mug.'] },
  storm: { at: 47, shows: ['Purple rain clouds roll over a big stack of logs. Rusty holds on to his hat and a whipping rope.', 'The logs are covered, tied up and finished with a giant bow. Rusty sits on top, under a rainbow.'] },
  traveler: { at: 47, shows: ['A badger under a huge backpack holds a map and looks up at the village windows. A snail points the way.', 'The badger opens the door of a new cottage. BB plays the lute, and neighbors bring flowers and a pie.'] },
  trickster: { at: 48, shows: ['Pip the raccoon leans on a toll gate made of a broom, a barrel and a crate, and holds out a hat for coins.', 'The toll gate has tumbled down, and Pip runs off with one shoe missing. The rabbit laughs.'] },
  vein: { at: 48, shows: ['Rusty holds a lantern up to a crack in the rocks that sparkles gold and blue. Two beetles wear sunglasses.', 'Rusty sits on a heap of gold and crystals with his arms in the air. A mole tips its helmet.'] },
};

const SLOW = 9000; // a host that doesn't answer in this long: try the next one
const loaded = new Map<string, HTMLImageElement>();
const loading = new Map<string, Promise<HTMLImageElement | null>>();
const failed = new Set<string>();

function from(url: string): Promise<HTMLImageElement | null> {
  return new Promise((done) => {
    const im = new Image(), late = setTimeout(() => done(null), SLOW);
    im.onload = () => { clearTimeout(late); im.decode().then(() => done(im), () => done(im)); };
    im.onerror = () => { clearTimeout(late); done(null); };
    im.src = url;
  });
}

/** An event's picture, once it has arrived; null when no host has it. */
export function eventPicture(id: string, k: Moment): Promise<HTMLImageElement | null> {
  const name = `${id}-${k}`;
  let p = loading.get(name);
  if (!p) {
    p = (async () => {
      for (const host of hosts()) {
        const im = await from(cdnUrl(host, EVENTS_REF, `play/events/${name}.webp`));
        if (im) { loaded.set(name, im); return im; }
      }
      failed.add(name);
      loading.delete(name); // a later visit may try again
      return null;
    })();
    loading.set(name, p);
  }
  return p;
}

/** A picture that's already here, or undefined. */
export const pictureNow = (id: string, k: Moment): HTMLImageElement | undefined => loaded.get(`${id}-${k}`);

/** Whether an event opens with its picture. Once its first picture couldn't be reached, it keeps today's card. */
export const painted = (id: string): boolean => !!PAINTED[id] && !failed.has(`${id}-1`);

/** Load an event's pictures ahead of time. */
export function warm(id: string | undefined): void {
  if (id && PAINTED[id]) { failed.delete(`${id}-1`); void eventPicture(id, 1); void eventPicture(id, 2); }
}

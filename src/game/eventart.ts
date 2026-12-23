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
export const EVENTS_REF = 'a85fa78dd54343bc791ee83ef7acdeb43e3144fa';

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
  // The special events [Sean, 12/23].
  aliens: { at: 50, shows: ['A flying saucer hovers over the farm and beams up a giant carrot. Two small turquoise visitors look down from it, and one of them wears a cooking pot for a hat.', 'The saucer has landed. The visitors hand over a glowing gift, a rabbit farmer hands them a bunch of carrots, and a bee tries on a space helmet.'] },
  arcane: { at: 51, shows: ['Cornelius sits up in bed in starry pajamas, one feather in the air. A tiny world of mountains, forests and rivers floats over his head, and his pillow has jumped off the bed.', 'Cornelius holds up a painted map so long that it unrolls down the steps and across the floor. A mouse slides down the end of it.'] },
  blocky: { at: 47, shows: ['A fluffy sheep stands nose to nose with a sheep made of toy blocks, in a tall square portal. Through it are block trees, block hills and a square sun.', 'The portal has shrunk to a small bright square. Two squirrels high-five on top of a tower of logs and blocks, and the block sheep shares its square grass with the fluffy sheep.'] },
  chekhovsky: { at: 47, shows: ['A grumpy old man with a cane stomps through the village. Ducks ride on the end of his very long gray beard.', 'The old man stomps away with the ducks still riding on his beard. He left a small bag on a bench, and he is almost smiling.'] },
  'dragon-egg': { at: 38, shows: ['A big speckled orange egg wiggles in a nest of ashes, wrapped in Rusty’s red cape. A bluebird toasts a marshmallow over it.', 'A baby dragon sits in the nest with half an eggshell on its head and puffs out a little smoke. Rusty cheers, and the feather on his hat is smoking.'] },
  'dragon-favor': { at: 41, shows: ['A huge green dragon with a tree growing on its back looks down through tiny glasses. Birds nest between its horns.', 'The dragon nods and pushes a heap of gold coins forward with one claw. The birds throw flower petals.'] },
  'goblin-king': { at: 50, shows: ['A small round goblin stands on a pile of barrels and pots and crowns himself. His crown is too big, and his scepter is a soup ladle. A crowd of goblins cheers.', 'Rusty peeks out of a bush with a spyglass. The goblins’ tent has fallen on the Goblin King, and only his crown and his ladle stick out.'] },
  labyrinth: { at: 50, shows: ['A leafy archway leads into a hedge maze with a golden glow in the middle. One of the two hedge lions yawns, and a rabbit is tangled in a ball of string.', 'Through the archway are a fountain and an open chest of gold and jewels. The hedge lions clap their paws, and a gnome naps by the water.'] },
  'madam-bo': { at: 49, shows: ['A smiling enchantress in a dress of flower petals waves a blooming twig. A bucket, a wheelbarrow and a hedgehog float in the air around her.', 'The enchantress winks. Behind her, bricks, beams and roof tiles fly into place on two new buildings, and the hedgehog rides on a roof tile.'] },
  'mana-storm': { at: 51, shows: ['Ribbons of purple and teal magic twist up from the village square. Coins, bread, a teapot and a happy chicken float around them. A mailbox has grown legs, and a cabbage has butterfly wings.', 'The magic swirls inside a giant glass jar, and Cornelius sits on the lid to keep it shut. The coins and the bread are back in neat piles.'] },
  meteor: { at: 40, shows: ['Cornelius leans over a glowing blue star rock in a crater. He is wearing goggles and oven mitts. A sheep nearby glows a little, too.', 'A shining silver-blue sword rests on an anvil. Cornelius holds his hammer and stares at it, covered in soot. The sheep still glows.'] },
  relic: { at: 50, shows: ['Three moles in candle helmets brush the dirt off a tall painted vase in a deep pit. One of them holds a pillow, just in case.', 'The vase stands on a red velvet cushion in one piece. The moles hug and toss their helmets, and Hank looks at the vase through a magnifying glass with a bag of coins in his hand.'] },
  sphinx: { at: 72, shows: ['A sphinx with small wings and a striped headcloth lies on top of a locked treasure chest. A long line of puzzled animals scratch their heads, and a camel has fallen asleep.', 'The sphinx sits beside the open chest with a paw on her heart. It is full of gold coins, with a bundle of logs beside it. The animals cheer.'] },
  'talking-cat': { at: 51, shows: ['A plump orange cat in a tiny top hat waves a paw from an old stone wall. A squirrel leans in to listen, and another cat rolls its eyes.', 'The cat lies on the wall with a gold coin between its paws and points with its tail to sparkles far away. A bluebird is wearing the hat.'] },
  'time-bubble': { at: 50, shows: ['A big rainbow bubble sits over the village. Inside it, everything is slow: a rabbit in a straw hat floats just above the grass, water hangs in the air over a tipped bucket, and a bee is in the middle of a long yawn. Outside, a snail zooms past.', 'The bubble glows gold. Inside it, squirrels, rabbits and bees put the roof on a new building and paint it, while the rabbit in the straw hat rests on a pile of hay. Outside, the snail waves a flag.'] },
  tomb: { at: 41, shows: ['Rusty tiptoes toward a round stone door with a lantern and a finger to his lips. The door is open a crack, and golden light shines out. Two stone statues peek at him.', 'The door is open on a room full of gold, and Rusty holds up a coin. Behind him, a mummy sleeps in a hammock with a teddy bear.'] },
  typhoon: { at: 53, shows: ['A giant swirl of wind and water spins on the sea, with a rubber duck, some fish and an octopus full of umbrellas riding around it. Food, logs and stone are stacked on the beach.', 'The storm is just a wisp of cloud. The food, logs and stone are safe on high ground, and a rabbit, a hedgehog and a crab have a picnic on top of them.'] },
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

/** Whether an event has a picture here to end on. */
export const pictured = (id: string): boolean => !!(pictureNow(id, 1) || pictureNow(id, 2));

/** Load an event's pictures ahead of time. */
export function warm(id: string | undefined): void {
  if (id && PAINTED[id]) { failed.delete(`${id}-1`); void eventPicture(id, 1); void eventPicture(id, 2); }
}

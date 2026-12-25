/**
 * Verde · Old Man Chekhovsky's reading questions [Sean 12/18]: the one special event that brings an
 * ELA question instead of math. Old Man Chekhovsky is a nod to a grumpy-old-man character Mr.
 * Chojnacki plays in class: grizzled, cynical, with an epic beard, and kinder than he lets on.
 *
 * Standard: KY RL.5.1, "Quote accurately from a text when explaining what the text says explicitly
 * and when drawing inferences from the text" (Learning Commons, Kentucky, pulled 12/18). Each item
 * names an inference and asks which sentence from the story best supports it. Every choice is
 * quoted from the story word for word (a test checks this). The wrong choices are true sentences
 * that show something else: the opposite feeling, how he looks, or the problem instead of the
 * proof. Their explanations say what each one shows and point back to the inference, without
 * giving the answer. Not counted as math: `realm.reading` keeps its own counts.
 */
export interface ReadingChoice { text: string; correct: boolean; explain: string }
export interface ReadingItem {
  id: string;
  story: string[]; // sentences, in order
  claim: string; // the inference
  choices: ReadingChoice[];
  why: string; // shown when right: repeats the answer and names the reasoning
}

export const READING_STANDARD = 'KY RL.5.1';
export const READING_HELP = [
  'Read the inference again, so you know what you are trying to prove.',
  'Check each sentence: does it prove the inference, or does it show something else, like how he looks or how he talks?',
  'Pick the sentence that proves it the most directly.',
];

export const READINGS: ReadingItem[] = [
  {
    id: 'sandwich',
    story: [
      'Old Man Chekhovsky stomped into the square, his beard dragging behind him like a gray cape.',
      '“Bah! Kids these days can’t tell a turnip from a tuba,” he grumbled.',
      'He kicked a pebble, then sat on a bench to scowl at the sky.',
      'When a little Bee Guard dropped her lunch in the mud, he grumbled again, but he quietly slid his own sandwich over to her.',
      'Then he went back to scowling, as if nothing had happened.',
    ],
    claim: 'Old Man Chekhovsky is kinder than he acts.',
    choices: [
      { text: 'When a little Bee Guard dropped her lunch in the mud, he grumbled again, but he quietly slid his own sandwich over to her.', correct: true, explain: '' },
      { text: '“Bah! Kids these days can’t tell a turnip from a tuba,” he grumbled.', correct: false, explain: 'That sentence shows him grumbling, which is how he acts. Look for something he does that shows kindness.' },
      { text: 'Old Man Chekhovsky stomped into the square, his beard dragging behind him like a gray cape.', correct: false, explain: 'That sentence tells how he looks and walks. It doesn’t show whether he is kind. Look for something he does for someone else.' },
      { text: 'He kicked a pebble, then sat on a bench to scowl at the sky.', correct: false, explain: 'That sentence shows his grumpy mood. Look for a moment when he does something kind, even while grumbling.' },
    ],
    why: 'Yes: “he quietly slid his own sandwich over to her.” He grumbles, but he gives away his own lunch, so he is kinder than he acts.',
  },
  {
    id: 'oak',
    story: [
      'Old Man Chekhovsky stroked his enormous beard and frowned at the forest.',
      'He pointed his cane at the oldest oak in the realm.',
      '“I remember when that tree was a twig. I watered it myself.”',
      'Then he complained that the clouds were too fluffy this year.',
    ],
    claim: 'Old Man Chekhovsky has lived in the realm for a very long time.',
    choices: [
      { text: '“I remember when that tree was a twig. I watered it myself.”', correct: true, explain: '' },
      { text: 'He pointed his cane at the oldest oak in the realm.', correct: false, explain: 'That sentence shows him pointing at the old tree, but not what he knows about it. Look for what he says about the tree.' },
      { text: 'Then he complained that the clouds were too fluffy this year.', correct: false, explain: 'That sentence shows he likes to complain. It doesn’t show how long he has lived here.' },
      { text: 'Old Man Chekhovsky stroked his enormous beard and frowned at the forest.', correct: false, explain: 'A big beard might hint that he is old, but it doesn’t show how long he has lived in this realm. Look for something he remembers seeing here.' },
    ],
    why: 'Yes: “I remember when that tree was a twig. I watered it myself.” The oldest oak in the realm was a twig when he got here, so he has lived here a very long time.',
  },
  {
    id: 'notebook',
    story: [
      'Old Man Chekhovsky squinted at your town for a long time.',
      '“Hmph. The roofs are crooked, and that farm smells like a goat’s sock,” he muttered.',
      'He walked every street twice.',
      'Before he left, he took out a tiny notebook and wrote, “Best town I’ve seen in fifty years.”',
      'He snapped the notebook shut and said, “Don’t let it go to your head.”',
    ],
    claim: 'Old Man Chekhovsky likes your town more than he says.',
    choices: [
      { text: 'Before he left, he took out a tiny notebook and wrote, “Best town I’ve seen in fifty years.”', correct: true, explain: '' },
      { text: '“Hmph. The roofs are crooked, and that farm smells like a goat’s sock,” he muttered.', correct: false, explain: 'That sentence shows what he says out loud: complaints. Look for what he really thinks, when he thinks nobody is reading.' },
      { text: 'Old Man Chekhovsky squinted at your town for a long time.', correct: false, explain: 'That sentence shows him looking closely, but not whether he likes what he sees.' },
      { text: 'He walked every street twice.', correct: false, explain: 'That sentence shows he looked carefully. It doesn’t show what he thought of the town.' },
    ],
    why: 'Yes: he wrote, “Best town I’ve seen in fifty years.” He complains out loud, but what he writes down shows he likes your town more than he says.',
  },
  {
    id: 'windmill',
    story: [
      '“Your windmill squeaks like a scared mouse,” Old Man Chekhovsky grumbled.',
      '“Nobody listens to old Chekhovsky.”',
      'He climbed the ladder with a grunt, tapped three gears with his cane and tightened one bolt.',
      'The windmill spun smooth and silent for the first time in weeks.',
      'He climbed down, brushed off his beard and asked if anyone had cookies.',
    ],
    claim: 'Old Man Chekhovsky knows a lot about fixing machines.',
    choices: [
      { text: 'The windmill spun smooth and silent for the first time in weeks.', correct: true, explain: '' },
      { text: '“Your windmill squeaks like a scared mouse,” Old Man Chekhovsky grumbled.', correct: false, explain: 'That sentence shows the windmill had a problem. It doesn’t show whether he can fix it. Look for what happened after he worked on it.' },
      { text: '“Nobody listens to old Chekhovsky.”', correct: false, explain: 'That sentence shows he feels ignored. It doesn’t show what he knows about machines.' },
      { text: 'He climbed down, brushed off his beard and asked if anyone had cookies.', correct: false, explain: 'That sentence shows he likes cookies. Look for the sentence that shows how his fix turned out.' },
    ],
    why: 'Yes: “The windmill spun smooth and silent for the first time in weeks.” One small fix made it work after weeks of squeaking, so he knows a lot about fixing machines.',
  },
];

/** The story for his next visit: one this realm hasn't had yet, starting from a different one in each realm. After all of them, none is left (M3m). */
export function readingFor(seed: number, read: string[] = []): ReadingItem | undefined {
  const left = READINGS.filter((x) => !read.includes(x.id));
  return left[(seed >>> 2) % (left.length || 1)];
}

/** The choices in a mixed-up order, the same order every time for that seed and day. */
export function choiceOrder(item: ReadingItem, seed: number, day: number): number[] {
  const order = item.choices.map((_, i) => i);
  let s = ((seed ^ Math.imul(day, 0x2f6b)) >>> 0) || 1;
  for (let k = order.length - 1; k > 0; k--) {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    const j = s % (k + 1);
    [order[k], order[j]] = [order[j], order[k]];
  }
  return order;
}

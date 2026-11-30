// Community posts: a question over one of our own photographs, asking swimmers to reply. They assert nothing, so there is nothing
// to verify; the wording itself is the only "fact" and is quoted from this file. No link in the caption: the point is the replies.
// DRAFT WORDING (30 Nov 2026): Dave to approve before these are scheduled.
import { CATEGORIES } from './config.js';
import { fact } from './facts.js';

const FILE = 'api/_lib/social/community.js';
export const QUESTIONS = [
  { id: 'below', headline: 'What have you seen below you?', scenes: ['jellyfish'], body: 'Jellyfish, kelp, a curious seal, or just green nothing? Tell us the best thing you have seen below you on a swim.' },
  { id: 'company', headline: 'Who do you swim with?', scenes: ['group'], body: 'A club, a group chat, one patient friend, or nobody at all? Tag the people who get you into the water.' },
  { id: 'home-water', headline: 'Where is your home water?', scenes: ['coast'], body: 'The beach, dam, river or pool you know best. Name it in the comments and tell us why it is yours.' },
  { id: 'coldest', headline: 'How cold was your coldest swim?', scenes: ['swimmer'], body: 'Give us the temperature, the place, and how long you stayed in.' },
  { id: 'wetsuit', headline: 'Wetsuit or skins?', scenes: ['swimmer-under'], body: 'Where do you draw the line, and has it moved over the years? Tell us below.' },
  { id: 'view', headline: 'Best view from the water?', scenes: ['landmark', 'coast'], body: 'Some views only swimmers get. Tell us yours, or post the photo in the comments.' },
  { id: 'start', headline: 'What got you into open water?', scenes: ['swimmer', 'group'], body: 'A dare, a friend, an injury, a bad year, a good one? We would like to hear how it started.' },
  { id: 'after', headline: 'First thing after a cold swim?', scenes: ['group', 'coast'], body: 'Tea, a hoodie, the car heater, or standing around talking until you shiver? Tell us your routine.' },
  { id: 'nerves', headline: 'What still makes you nervous out there?', scenes: ['water', 'jellyfish'], body: 'Even experienced swimmers have one. Waves, depth, boats, weed, the first minute? Say it below.' },
  { id: 'dawn', headline: 'Early swim or late swim?', scenes: ['landmark', 'coast'], body: 'Which one is yours, and what makes it worth it?' },
  { id: 'winter', headline: 'Do you swim through winter?', scenes: ['swimmer', 'swimmer-under'], body: 'If you do, what keeps you going? If you stop, when do you start again?' },
  { id: 'next', headline: 'What swim is next for you?', scenes: ['swimmer', 'landmark'], body: 'An event, a crossing, a distance, or just getting back in. Put it in the comments so we can cheer you on.' },
];

export function communityPosts() {
  return QUESTIONS.map((q) => ({
    category: CATEGORIES.COMMUNITY, angle: 'question', sourceKey: `community:${q.id}`, sourceUrl: 'https://www.swimloading.com',
    visual: { headline: q.headline, sub: 'Tell us in the comments', chip: null }, scenes: q.scenes, noLink: true,
    captionBody: q.body,
    facts: [fact('question', q.headline, { file: FILE, quote: q.headline }), fact('body', q.body, { file: FILE, quote: q.body })],
    image: { url: null, licenceVerified: true, note: 'Own photograph.' },
    freshnessAssessment: 'Evergreen question. No factual claim.',
  }));
}

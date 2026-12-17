import type { PictureKey } from '../components/PictureVisuals';

export interface QuickAlphabetCard {
  id: string;
  title: string;
  malayalam: string;
  speakText: string;
  picture: PictureKey;
}

export interface TierMilestone {
  tier: number;
  startLevel: number;
  title: string;
  malayalamTitle: string;
  picture: PictureKey;
}

export interface TeachItem {
  id: string;
  english: string;
  malayalam: string;
  pronunciationTip: string;
  sentence: string;
  sentenceMalayalam: string;
  picture: PictureKey;
  colorHex?: string;
  numberLabel?: string;
}

export interface PictureOption {
  label: string;
  malayalam: string;
  picture: PictureKey;
  colorHex?: string;
  numberLabel?: string;
}

export interface LessonExercise {
  id: string;
  type: 'picture-pick' | 'picture-choice' | 'tile-build' | 'speak-repeat';
  prompt: string;
  promptMalayalam: string;
  speakText: string;
  correctAnswer: string;
  malayalamMeaning: string;
  pronunciationTip: string;
  picture?: PictureKey;
  colorHex?: string;
  numberLabel?: string;
  pictureOptions?: PictureOption[];
  textOptions?: string[];
  tileWords?: string[];
}

export interface GeneratedLesson {
  level: number;
  tier: number;
  title: string;
  malayalamTitle: string;
  bannerImageKey: 'alphabet' | 'vocab' | 'actions' | 'grammar' | 'accent' | 'studio';
  teachItems: TeachItem[];
  exercises: LessonExercise[];
}

export const QUICK_ALPHABET_CARDS: QuickAlphabetCard[] = [
  { id: 'az-a', title: 'A · Apple', malayalam: 'ആപ്പിൾ', speakText: 'A for Apple', picture: 'apple' },
  { id: 'az-b', title: 'B · Ball', malayalam: 'പന്ത്', speakText: 'B for Ball', picture: 'ball' },
  { id: 'az-c', title: 'C · Cat', malayalam: 'പൂച്ച', speakText: 'C for Cat', picture: 'cat' },
  { id: 'az-d', title: 'D · Dog', malayalam: 'നായ', speakText: 'D for Dog', picture: 'dog' },
  { id: 'az-e', title: 'E · Elephant', malayalam: 'ആന', speakText: 'E for Elephant', picture: 'elephant' },
  { id: 'az-f', title: 'F · Fish', malayalam: 'മത്സ്യം', speakText: 'F for Fish', picture: 'fish' },
  { id: 'az-g', title: 'G · Grapes', malayalam: 'മുന്തിരി', speakText: 'G for Grapes', picture: 'grapes' },
  { id: 'az-h', title: 'H · Hat', malayalam: 'തൊപ്പി', speakText: 'H for Hat', picture: 'hat' },
  { id: 'az-i', title: 'I · Ice Cream', malayalam: 'ഐസ്ക്രീം', speakText: 'I for Ice Cream', picture: 'icecream' },
  { id: 'az-j', title: 'J · Jug', malayalam: 'ജഗ്ഗ്', speakText: 'J for Jug', picture: 'jug' },
  { id: 'az-k', title: 'K · Kite', malayalam: 'പട്ടം', speakText: 'K for Kite', picture: 'kite' },
  { id: 'az-l', title: 'L · Lion', malayalam: 'സിംഹം', speakText: 'L for Lion', picture: 'lion' },
  { id: 'az-m', title: 'M · Moon', malayalam: 'ചന്ദ്രൻ', speakText: 'M for Moon', picture: 'moon' },
  { id: 'az-n', title: 'N · Nest', malayalam: 'കിളിക്കൂട്', speakText: 'N for Nest', picture: 'nest' },
  { id: 'az-o', title: 'O · Orange', malayalam: 'ഓറഞ്ച്', speakText: 'O for Orange', picture: 'orange' },
  { id: 'az-p', title: 'P · Pencil', malayalam: 'പെൻസിൽ', speakText: 'P for Pencil', picture: 'pencil' },
  { id: 'az-q', title: 'Q · Queen', malayalam: 'രാജ്ഞി', speakText: 'Q for Queen', picture: 'queen' },
  { id: 'az-r', title: 'R · Rabbit', malayalam: 'മുയൽ', speakText: 'R for Rabbit', picture: 'rabbit' },
  { id: 'az-s', title: 'S · Sun', malayalam: 'സൂര്യൻ', speakText: 'S for Sun', picture: 'sun' },
  { id: 'az-t', title: 'T · Tree', malayalam: 'മരം', speakText: 'T for Tree', picture: 'tree' },
  { id: 'az-u', title: 'U · Umbrella', malayalam: 'കുട', speakText: 'U for Umbrella', picture: 'umbrella' },
  { id: 'az-v', title: 'V · Van', malayalam: 'വാൻ', speakText: 'V for Van', picture: 'van' },
  { id: 'az-w', title: 'W · Watch', malayalam: 'വാച്ച്', speakText: 'W for Watch', picture: 'watch' },
  { id: 'az-x', title: 'X · Xylophone', malayalam: 'സൈലോഫോൺ', speakText: 'X for Xylophone', picture: 'xylophone' },
  { id: 'az-y', title: 'Y · Yacht', malayalam: 'ബോട്ട്', speakText: 'Y for Yacht', picture: 'yacht' },
  { id: 'az-z', title: 'Z · Zebra', malayalam: 'വരയൻ കുതിര', speakText: 'Z for Zebra', picture: 'zebra' },
];

export const TIER_MILESTONES: TierMilestone[] = [
  {
    tier: 1,
    startLevel: 1,
    title: 'First Pictures & A–Z',
    malayalamTitle: 'അക്ഷരങ്ങളും ആദ്യ വാക്കുകളും',
    picture: 'apple',
  },
  {
    tier: 2,
    startLevel: 10,
    title: 'Everyday Objects & Food',
    malayalamTitle: 'നിത്യജീവിതത്തിലെ വാക്കുകൾ',
    picture: 'bread',
  },
  {
    tier: 3,
    startLevel: 20,
    title: 'Action Words & Habits',
    malayalamTitle: 'പ്രവൃത്തികളും ദിനചര്യകളും',
    picture: 'run',
  },
  {
    tier: 4,
    startLevel: 35,
    title: 'Grammar & Prepositions',
    malayalamTitle: 'വാക്യനിർമ്മാണവും സ്ഥാനങ്ങളും',
    picture: 'prep-on',
  },
  {
    tier: 5,
    startLevel: 50,
    title: 'British Conversation & Fluency',
    malayalamTitle: 'ബ്രിട്ടീഷ് ഇംഗ്ലീഷ് സംഭാഷണം',
    picture: 'cafe',
  },
];

interface VocabEntry {
  english: string;
  malayalam: string;
  tip: string;
  sentence: string;
  sentenceMl: string;
  picture: PictureKey;
  colorHex?: string;
  numberLabel?: string;
}

const VOCAB_BANK: VocabEntry[] = [
  { english: 'Apple', malayalam: 'ആപ്പിൾ', tip: 'Say: A-puhl (ആ-പ്പൾ)', sentence: 'I eat a fresh red apple.', sentenceMl: 'ഞാൻ ഒരു പുതിയ ചുവന്ന ആപ്പിൾ കഴിക്കുന്നു.', picture: 'apple' },
  { english: 'Ball', malayalam: 'പന്ത്', tip: 'Say: Bawl (ബോൾ)', sentence: 'Pass the blue ball to me.', sentenceMl: 'നീല പന്ത് എനിക്ക് തരൂ.', picture: 'ball' },
  { english: 'Cat', malayalam: 'പൂച്ച', tip: 'Say: Kat (കാറ്റ്)', sentence: 'The little cat sleeps on the mat.', sentenceMl: 'ചെറിയ പൂച്ച പായയിൽ ഉറങ്ങുന്നു.', picture: 'cat' },
  { english: 'Dog', malayalam: 'നായ', tip: 'Say: Dog (ഡോഗ്)', sentence: 'Our friendly dog runs fast.', sentenceMl: 'നമ്മുടെ നായ വേഗത്തിൽ ഓടുന്നു.', picture: 'dog' },
  { english: 'Elephant', malayalam: 'ആന', tip: 'Say: Eh-li-fuhnt', sentence: 'The elephant drinks cool water.', sentenceMl: 'ആന തണുത്ത വെള്ളം കുടിക്കുന്നു.', picture: 'elephant' },
  { english: 'Fish', malayalam: 'മത്സ്യം', tip: 'Say: Fish (ഫിഷ്)', sentence: 'Bright fish swim in the river.', sentenceMl: 'നിറമുള്ള മത്സ്യങ്ങൾ പുഴയിൽ നീന്തുന്നു.', picture: 'fish' },
  { english: 'Grapes', malayalam: 'മുന്തിരി', tip: 'Say: Grayps (ഗ്രേപ്സ്)', sentence: 'Sweet grapes grow on the vine.', sentenceMl: 'മധുരമുള്ള മുന്തിരി വള്ളിയിൽ വളരുന്നു.', picture: 'grapes' },
  { english: 'Hat', malayalam: 'തൊപ്പി', tip: 'Say: Hat (ഹാറ്റ്)', sentence: 'Wear your hat in the sun.', sentenceMl: 'വെയിലത്ത് തൊപ്പി ധരിക്കൂ.', picture: 'hat' },
  { english: 'Sun', malayalam: 'സൂര്യൻ', tip: 'Say: Suhn (സൺ)', sentence: 'The warm sun shines today.', sentenceMl: 'ഇന്ന് സൂര്യൻ പ്രകാശിക്കുന്നു.', picture: 'sun' },
  { english: 'Moon', malayalam: 'ചന്ദ്രൻ', tip: 'Say: Moon (മൂൺ)', sentence: 'Look at the silver moon tonight.', sentenceMl: 'ഇന്ന് രാത്രി ചന്ദ്രനെ നോക്കൂ.', picture: 'moon' },
  { english: 'Book', malayalam: 'പുസ്തകം', tip: 'Say: Buk (ബുക്ക്)', sentence: 'Open your English book now.', sentenceMl: 'നിങ്ങളുടെ ഇംഗ്ലീഷ് പുസ്തകം തുറക്കൂ.', picture: 'book' },
  { english: 'Pencil', malayalam: 'പെൻസിൽ', tip: 'Say: Pen-suhl', sentence: 'Write neatly with your pencil.', sentenceMl: 'പെൻസിൽ കൊണ്ട് വൃത്തിയായി എഴുതൂ.', picture: 'pencil' },
  { english: 'School', malayalam: 'സ്കൂൾ / വിദ്യാലയം', tip: 'Say: Skool (സ്കൂൾ)', sentence: 'We walk to school every morning.', sentenceMl: 'ഞങ്ങൾ എല്ലാ ദിവസവും രാവിലെ സ്കൂളിലേക്ക് നടക്കുന്നു.', picture: 'school' },
  { english: 'Teacher', malayalam: 'അധ്യാപകൻ / അധ്യാപിക', tip: 'Say: Tee-chuh (British silent r)', sentence: 'Listen carefully to the teacher.', sentenceMl: 'അധ്യാപകനെ ശ്രദ്ധയോടെ കേൾക്കൂ.', picture: 'teacher' },
  { english: 'Water', malayalam: 'വെള്ളം', tip: 'Say: Waw-tuh (British UK)', sentence: 'Please drink clean water.', sentenceMl: 'ദയവായി ശുദ്ധജലം കുടിക്കൂ.', picture: 'water' },
  { english: 'Bread', malayalam: 'ബ്രഡ് / റൊട്ടി', tip: 'Say: Bred (ബ്രെഡ്)', sentence: 'I have warm bread for breakfast.', sentenceMl: 'പ്രഭാതഭക്ഷണത്തിന് എനിക്ക് ബ്രഡ് ഉണ്ട്.', picture: 'bread' },
  { english: 'Milk', malayalam: 'പാൽ', tip: 'Say: Milk (മിൽക്ക്)', sentence: 'A glass of milk keeps us strong.', sentenceMl: 'ഒരു ഗ്ലാസ് പാൽ നമ്മെ ശക്തരാക്കുന്നു.', picture: 'milk' },
  { english: 'Tea', malayalam: 'ചായ', tip: 'Say: Tee (ടീ)', sentence: 'Would you like a cup of tea?', sentenceMl: 'നിങ്ങൾക്ക് ഒരു കപ്പ് ചായ വേണോ?', picture: 'tea' },
  { english: 'Mango', malayalam: 'മാമ്പഴം', tip: 'Say: Mang-goh', sentence: 'This yellow mango is very sweet.', sentenceMl: 'ഈ മഞ്ഞ മാമ്പഴം വളരെ മധുരമുള്ളതാണ്.', picture: 'mango' },
  { english: 'Banana', malayalam: 'വാഴപ്പഴം', tip: 'Say: Buh-nah-nuh (British UK)', sentence: 'Eat a ripe banana after lunch.', sentenceMl: 'ഉച്ചഭക്ഷണത്തിന് ശേഷം പഴം കഴിക്കൂ.', picture: 'banana' },
  { english: 'House', malayalam: 'വീട്', tip: 'Say: Hows (ഹൗസ്)', sentence: 'Our house has a green garden.', sentenceMl: 'ഞങ്ങളുടെ വീടിന് പച്ച തോട്ടമുണ്ട്.', picture: 'house' },
  { english: 'Family', malayalam: 'കുടുംബം', tip: 'Say: Fam-uh-lee', sentence: 'I love my caring family.', sentenceMl: 'ഞാൻ എന്റെ കുടുംബത്തെ സ്നേഹിക്കുന്നു.', picture: 'family' },
  { english: 'Tree', malayalam: 'മരം', tip: 'Say: Tree (ട്രീ)', sentence: 'Birds rest on the tall tree.', sentenceMl: 'കിളികൾ വലിയ മരത്തിൽ വിശ്രമിക്കുന്നു.', picture: 'tree' },
  { english: 'Flower', malayalam: 'പൂവ്', tip: 'Say: Flow-uh (British UK)', sentence: 'Smell this lovely pink flower.', sentenceMl: 'ഈ മനോഹരമായ പൂവ് മണത്തുനോക്കൂ.', picture: 'flower' },
  { english: 'Rain', malayalam: 'മഴ', tip: 'Say: Rayn (റെയിൻ)', sentence: 'Take an umbrella in the rain.', sentenceMl: 'മഴയത്ത് കുട എടുക്കൂ.', picture: 'rain' },
  { english: 'Umbrella', malayalam: 'കുട', tip: 'Say: Uhm-brel-uh', sentence: 'Hold the umbrella above your head.', sentenceMl: 'തലയ്ക്ക് മുകളിൽ കുട പിടിക്കൂ.', picture: 'umbrella' },
  { english: 'Clock', malayalam: 'ക്ലോക്ക് / സമയം', tip: 'Say: Klok (ക്ലോക്ക്)', sentence: 'Check the clock on the wall.', sentenceMl: 'ചുമരിലെ ക്ലോക്കിൽ സമയം നോക്കൂ.', picture: 'clock' },
  { english: 'Run', malayalam: 'ഓടുക', tip: 'Say: Ruhn (റൺ)', sentence: 'I run in the park each morning.', sentenceMl: 'ഞാൻ എല്ലാ രാവിലെയും പാർക്കിൽ ഓടുന്നു.', picture: 'run' },
  { english: 'Read', malayalam: 'വായിക്കുക', tip: 'Say: Reed (റീഡ്)', sentence: 'Read ten pages every evening.', sentenceMl: 'എല്ലാ വൈകുന്നേരവും പത്ത് പേജ് വായിക്കൂ.', picture: 'read' },
  { english: 'Write', malayalam: 'എഴുതുക', tip: 'Say: Ryt (റൈറ്റ്)', sentence: 'Write your full name clearly.', sentenceMl: 'നിങ്ങളുടെ പേര് വ്യക്തമായി എഴുതൂ.', picture: 'write' },
  { english: 'Smile', malayalam: 'പുഞ്ചിരിക്കുക', tip: 'Say: Smyl (സ്മൈൽ)', sentence: 'Always greet friends with a smile.', sentenceMl: 'എപ്പോഴും സുഹൃത്തുക്കളെ പുഞ്ചിരിയോടെ വരവേൽക്കൂ.', picture: 'smile' },
  { english: 'Help', malayalam: 'സഹായിക്കുക', tip: 'Say: Help (ഹെൽപ്)', sentence: 'Let us help each other today.', sentenceMl: 'നമുക്ക് ഇന്ന് പരസ്പരം സഹായിക്കാം.', picture: 'help' },
  { english: 'On', malayalam: 'മുകളിൽ', tip: 'Say: On (ഓൺ)', sentence: 'The book is on the table.', sentenceMl: 'പുസ്തകം മേശയുടെ മുകളിലാണ്.', picture: 'prep-on' },
  { english: 'In', malayalam: 'ഉള്ളിൽ', tip: 'Say: In (ഇൻ)', sentence: 'The pencils are in the bag.', sentenceMl: 'പെൻസിലുകൾ ബാഗിനുള്ളിലാണ്.', picture: 'prep-in' },
  { english: 'Under', malayalam: 'താഴെ / അടിയിൽ', tip: 'Say: Uhn-duh (British UK)', sentence: 'The cat sits under the chair.', sentenceMl: 'പൂച്ച കസേരയുടെ അടിയിൽ ഇരിക്കുന്നു.', picture: 'prep-under' },
  { english: 'Near', malayalam: 'അടുത്ത്', tip: 'Say: Nee-uh (British UK)', sentence: 'Stand near the wooden bridge.', sentenceMl: 'മരപ്പാലത്തിന് അടുത്ത് നിൽക്കൂ.', picture: 'prep-near' },
  { english: 'Bridge', malayalam: 'പാലം', tip: 'Say: Brij (ബ്രിഡ്ജ്)', sentence: 'Walk safely across the bridge.', sentenceMl: 'പാലത്തിലൂടെ സുരക്ഷിതമായി നടക്കൂ.', picture: 'bridge' },
  { english: 'Cafe', malayalam: 'കഫേ', tip: 'Say: Ka-fay (കഫേ)', sentence: 'Shall we meet at the cafe?', sentenceMl: 'നമുക്ക് കഫേയിൽ വെച്ച് കാണാമോ?', picture: 'cafe' },
  { english: 'Red Colour', malayalam: 'ചുവപ്പ് നിറം', tip: 'Say: Red Kuh-luh (British)', sentence: 'Red is a bright warm colour.', sentenceMl: 'ചുവപ്പ് ഒരു തിളക്കമുള്ള നിറമാണ്.', picture: 'apple', colorHex: '#ef4444' },
  { english: 'Blue Colour', malayalam: 'നീല നിറം', tip: 'Say: Bloo Kuh-luh', sentence: 'Look at the clear blue sky.', sentenceMl: 'തെളിഞ്ഞ നീല ആകാശം നോക്കൂ.', picture: 'cloud', colorHex: '#3b82f6' },
  { english: 'Green Colour', malayalam: 'പച്ച നിറം', tip: 'Say: Green Kuh-luh', sentence: 'Green leaves wave in the breeze.', sentenceMl: 'പച്ച ഇലകൾ കാറ്റിൽ ആടുന്നു.', picture: 'tree', colorHex: '#22c55e' },
  { english: 'Number One', malayalam: 'ഒന്ന് (1)', tip: 'Say: Wuhn (വൺ)', sentence: 'I have one notebook today.', sentenceMl: 'എന്റെ കയ്യിൽ ഇന്ന് ഒരു നോട്ടുബുക്ക് ഉണ്ട്.', picture: 'book', numberLabel: '1' },
  { english: 'Number Two', malayalam: 'രണ്ട് (2)', tip: 'Say: Too (ടൂ)', sentence: 'There are two apples here.', sentenceMl: 'ഇവിടെ രണ്ട് ആപ്പിളുകൾ ഉണ്ട്.', picture: 'apple', numberLabel: '2' },
  { english: 'Number Three', malayalam: 'മൂന്ന് (3)', tip: 'Say: Three (ത്രീ)', sentence: 'Three birds sing on the tree.', sentenceMl: 'മൂന്ന് കിളികൾ മരത്തിൽ പാടുന്നു.', picture: 'bird', numberLabel: '3' },
];

function getTierForLevel(level: number): TierMilestone {
  let active = TIER_MILESTONES[0];
  for (const ms of TIER_MILESTONES) {
    if (level >= ms.startLevel) {
      active = ms;
    }
  }
  return active;
}

function getBannerForTier(tier: number): GeneratedLesson['bannerImageKey'] {
  switch (tier) {
    case 1:
      return 'alphabet';
    case 2:
      return 'vocab';
    case 3:
      return 'actions';
    case 4:
      return 'grammar';
    default:
      return tier % 2 === 0 ? 'studio' : 'accent';
  }
}

function rotateShuffleWords(words: string[], seed: number): string[] {
  const arr = [...words];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = (seed + i * 7) % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export function buildLessonForLevel(levelInput: number): GeneratedLesson {
  const level = Math.max(1, Math.floor(levelInput));
  const tierInfo = getTierForLevel(level);
  const startIdx = ((level - 1) * 3) % VOCAB_BANK.length;

  const picked: VocabEntry[] = [
    VOCAB_BANK[startIdx % VOCAB_BANK.length],
    VOCAB_BANK[(startIdx + 1) % VOCAB_BANK.length],
    VOCAB_BANK[(startIdx + 2) % VOCAB_BANK.length],
  ];
  const distractor = VOCAB_BANK[(startIdx + 7) % VOCAB_BANK.length];

  const teachItems: TeachItem[] = picked.map((entry, idx) => ({
    id: `lv${level}-t${idx + 1}`,
    english: entry.english,
    malayalam: entry.malayalam,
    pronunciationTip: entry.tip,
    sentence: entry.sentence,
    sentenceMalayalam: entry.sentenceMl,
    picture: entry.picture,
    colorHex: entry.colorHex,
    numberLabel: entry.numberLabel,
  }));

  const [itemA, itemB, itemC] = teachItems;
  const distractorOpt: PictureOption = {
    label: distractor.english,
    malayalam: distractor.malayalam,
    picture: distractor.picture,
    colorHex: distractor.colorHex,
    numberLabel: distractor.numberLabel,
  };

  const toPicOpt = (t: TeachItem): PictureOption => ({
    label: t.english,
    malayalam: t.malayalam,
    picture: t.picture,
    colorHex: t.colorHex,
    numberLabel: t.numberLabel,
  });

  const picOptions1 = [toPicOpt(itemA), toPicOpt(itemB), toPicOpt(itemC), distractorOpt];
  const picOptions2 = [toPicOpt(itemB), toPicOpt(itemC), distractorOpt, toPicOpt(itemA)];

  const cleanTileSentence = itemC.sentence.replace(/[.?!]+$/g, '');
  const tileWordsRaw = cleanTileSentence.split(/\s+/).filter(Boolean);
  const shuffledTiles = rotateShuffleWords(tileWordsRaw, level);

  const exercises: LessonExercise[] = [
    {
      id: `lv${level}-ex1`,
      type: 'picture-pick',
      prompt: `Select the picture for "${itemA.english}"`,
      promptMalayalam: `"${itemA.malayalam}" എന്നതിന്റെ ചിത്രം തിരഞ്ഞെടുക്കൂ`,
      speakText: itemA.english,
      correctAnswer: itemA.english,
      malayalamMeaning: itemA.malayalam,
      pronunciationTip: itemA.pronunciationTip,
      pictureOptions: picOptions1,
    },
    {
      id: `lv${level}-ex2`,
      type: 'picture-choice',
      prompt: 'Choose the English sentence matching this picture',
      promptMalayalam: 'ഈ ചിത്രത്തിന് ചേരുന്ന ഇംഗ്ലീഷ് വാക്യം തിരഞ്ഞെടുക്കൂ',
      speakText: itemB.sentence,
      correctAnswer: itemB.sentence,
      malayalamMeaning: itemB.sentenceMalayalam,
      pronunciationTip: itemB.pronunciationTip,
      picture: itemB.picture,
      colorHex: itemB.colorHex,
      numberLabel: itemB.numberLabel,
      textOptions: [
        itemA.sentence,
        itemB.sentence,
        itemC.sentence,
        distractor.sentence,
      ],
    },
    {
      id: `lv${level}-ex3`,
      type: 'tile-build',
      prompt: 'Arrange the words to build the sentence',
      promptMalayalam: `വാക്കുകൾ ക്രമപ്പെടുത്തി എഴുതൂ: "${itemC.sentenceMalayalam}"`,
      speakText: itemC.sentence,
      correctAnswer: cleanTileSentence,
      malayalamMeaning: itemC.sentenceMalayalam,
      pronunciationTip: itemC.pronunciationTip,
      picture: itemC.picture,
      colorHex: itemC.colorHex,
      numberLabel: itemC.numberLabel,
      tileWords: shuffledTiles,
    },
    {
      id: `lv${level}-ex4`,
      type: 'speak-repeat',
      prompt: 'Listen & repeat in British English',
      promptMalayalam: 'കേട്ട് അതേപോലെ ഉറക്കെ പറയൂ',
      speakText: itemA.sentence,
      correctAnswer: itemA.sentence,
      malayalamMeaning: itemA.sentenceMalayalam,
      pronunciationTip: itemA.pronunciationTip,
      picture: itemA.picture,
      colorHex: itemA.colorHex,
      numberLabel: itemA.numberLabel,
    },
    {
      id: `lv${level}-ex5`,
      type: 'picture-pick',
      prompt: `Final check: Tap "${itemB.english}"`,
      promptMalayalam: `അവസാന ചോദ്യം: "${itemB.malayalam}" തിരഞ്ഞെടുക്കൂ`,
      speakText: itemB.english,
      correctAnswer: itemB.english,
      malayalamMeaning: itemB.malayalam,
      pronunciationTip: itemB.pronunciationTip,
      pictureOptions: picOptions2,
    },
  ];

  return {
    level,
    tier: tierInfo.tier,
    title: `Level ${level} · ${itemA.english}, ${itemB.english} & ${itemC.english}`,
    malayalamTitle: `${tierInfo.malayalamTitle} (ഘട്ടം ${level})`,
    bannerImageKey: getBannerForTier(tierInfo.tier),
    teachItems,
    exercises,
  };
}

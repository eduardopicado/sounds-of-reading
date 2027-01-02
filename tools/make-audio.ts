/* Records the things the app says, once, ahead of time, with ElevenLabs.
 *
 * The iPad offers web pages only Apple's lowest-tier voice — super-compact
 * Karen — and no downloaded voice ever reaches a web page, so the only way to
 * get a clear Australian voice in front of the child is to record the words
 * in advance and ship them.
 *
 * This runs on a laptop or in a Claude session, never in the app. The key
 * lives in the environment here and is never built into the site: the app
 * only ever loads finished .mp3 files from its own origin, so nothing leaves
 * the iPad.
 *
 * Three groups are deliberately not recorded:
 *  - made-up words: no engine says "shink" convincingly without hand-written
 *    phonetics, and the device voice for them is what keeps Real or Silly
 *    honest (see deviceVoiceOnly in src/lib/speech.ts);
 *  - the names of the sounds on their own ("sh", "ai", "a_e"): a voice reads
 *    them as letter names, which in a phonics app is worse than nothing;
 *  - sentences with numbers filled in many ways, such as most maths
 *    explanations: too many to record, and a sentence glued together from
 *    pieces sounds choppy. Where there are few enough (the times tables,
 *    the days and months, the chess pieces) every one is recorded. All
 *    three groups stay with the device voice.
 *
 * Whole sentences do join well, so one that several lines share is recorded
 * once (recordings() below).
 *
 * The environment it needs:
 *   ELEVENLABS_API_KEY   the key, as an environment secret
 *   ELEVENLABS_VOICE_EN  the Australian English voice's id
 *   ELEVENLABS_VOICE_PT  the Brazilian Portuguese voice's id, for the referee and the teacher
 *   ELEVENLABS_VOICE_PT_COMMENTATOR  the Brazilian football commentator's id
 *   ELEVENLABS_MODEL     the model; eleven_v4 unless set
 *   ELEVENLABS_FORMAT    the file format; mp3_44100_64 unless set
 *
 *   npm run make:audio -- --dry               how many clips are missing, and the cost
 *   npm run make:audio -- --list clips.txt    every clip, one a line, to read through
 *   npm run make:audio -- --todo docs/to-record.md  what is still to record, by voice (the content
 *                                             test checks that file is up to date)
 *   npm run make:audio -- --voices            the voices the key can use, Australian first
 *   npm run make:audio -- --audition ID,ID    ten test words in each voice, into audition/<voice>-<model>/
 *                                             (set ELEVENLABS_MODEL to hear the same voice on another model)
 *   npm run make:audio -- --audition-pt ID,ID the same in Portuguese, the referee's and teacher's lines,
 *                                             Brazilian voices only
 *   npm run make:audio -- --audition-commentator ID,ID  the same with the commentator's goals and saves
 *   npm run make:audio -- --only rain         one clip, to hear it before the rest
 *   npm run make:audio -- --game sentences,wow-words  only what these games say (the names are in GAMES below)
 *   npm run make:audio -- --voice pt,pt-commentator  only what these voices say (en, pt, pt-commentator)
 *   npm run make:audio                        everything missing
 *
 * Existing files are left alone, so a run costs only what is new.
 *
 * Portuguese is always Brazilian. Before a Portuguese line is recorded its
 * voice is looked up, and the run stops unless ElevenLabs says it speaks
 * Portuguese with a Brazilian accent (brazilianProblem below). */

import { mkdirSync, writeFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ALL_FAMILIES, ALL_PHRASES, ALL_SIGHT_WORDS, PRACTICE_SOUNDS, REAL_WORDS, buildWord,
} from '../src/content/index';
import { clipId, sentencesOf, speakable } from '../src/lib/clip-id';
import { HELP_SAYS, THEMES } from '../src/content/word-search';
import { SPELL_SAYS } from '../src/content/foosball';
import { END_OR_INSIDE } from '../src/content/sort-sets';
import { chessLines } from '../src/content/chess-says';
import { dayAndMonthLines, shapeLines, timeLines, whiteboardLines } from '../src/content/maths-says';
import { angleLines } from '../src/content/angles';
import { partLines } from '../src/content/word-parts';
import { storyLines } from '../src/content/stories';
import { beatLines } from '../src/content/beat-time';
import { phraseLines } from '../src/content/flash-phrases';
import { refereeLines, weighLines } from '../src/content/bjj';
import { mapLines } from '../src/content/world';
import { country, flagLines } from '../src/content/flags';
import { capitalLines } from '../src/content/capitals';
import { treasureLines } from '../src/content/treasure';
import { jigsawLines } from '../src/content/jigsaw';
import { animalLines } from '../src/content/animals';
import { footballLines } from '../src/content/football-rules';
import { spaceLines } from '../src/content/space';
import { measureLines } from '../src/content/measure';
import { chanceLines } from '../src/content/chance';
import { codeLines } from '../src/content/coding';
import { calendarLines } from '../src/content/calendar';
import { orbitLines } from '../src/content/orbits';
import { punctuationLines } from '../src/content/punctuation';
import { englishLines } from '../src/content/english';
import { scienceLines } from '../src/content/science';
import { safetyLines } from '../src/content/safety';
import { historyLines } from '../src/content/history';
import { musicLines } from '../src/content/music';
import { foodLines } from '../src/content/food';
import { verbLines } from '../src/content/verbs';
import { rhymeLines } from '../src/content/rhyme';
import { binLines } from '../src/content/bins';
import { patternLines } from '../src/content/patterns';
import { sportLines } from '../src/content/feelings';
import { paintLines } from '../src/content/paint';
import { mirrorLines } from '../src/content/mirror';
import { blocksLines } from '../src/content/times-blocks';
import { formationLines } from '../src/content/formations';
import { pixelLines } from '../src/content/pixels';
import { dayLines } from '../src/content/celebrations';
import { bellLines } from '../src/content/bells';
import { sentenceLines } from '../src/content/sentences';
import { wowLines } from '../src/content/wow-words';
import { heardAnswers } from './answer-lines';
import {
  EN_CLOSE, EN_OWN_GOALS, EN_POSTS, EN_SAVES, PT_CHAMPIONS, PT_CLOSE, PT_OWN_GOALS, PT_POSTS, PT_SAVES, enChampion, enGoal, ptGoals,
} from '../src/content/commentary';
import { TEAMS, flagCountries, real } from '../src/games/teams';
import { RECORDED_NAMES } from '../src/lib/name';
import { solidLines, sprintLines, surveyLines } from '../src/content/maths';
import { saysLines } from '../src/content/coach-says';
import { ALL_BIG_WORDS, bigSaid } from '../src/content/big-words';

const OUT = join(process.cwd(), 'public', 'audio');
const API = 'https://api.elevenlabs.io/v1';

/** the lines the app says to the child that are not words from content */
const UI_LINES = [
  'Well done!', 'Bingo! Well done!', 'Brilliant!', 'Perfect!', 'Good reading!',
  'Perfect sorting!', 'Nice work!', 'Pick one word from every row first',
  'You win!', 'What a match!', 'Good game!', 'Every one a goal!', 'Good passing!', 'Every one right!', 'Good spelling!',
  'Beautiful writing!', 'Good writing!', 'Well spotted!', 'Find every b', 'Find every d', 'Find every p', 'Find every q',
  'Every word found!', 'Every word, and no help!',
  /* what each game says at the end of a round (its cheer, in src/games/);
     the content test checks every cheer is here */
  'Good counting!', 'Good map reading!', 'Good planning!', 'Good taking!', 'Good looking!', 'Good hunting!',
  'Good moving!', 'Ready to play!', 'Good finding!', 'Good sprinting!', 'Good building!', 'That is it!',
  /* a medal won (src/lib/medals.ts), and in Bingo after "Bingo!" */
  'Bronze medal!', 'Silver medal!', 'Gold medal!', 'Bingo! Bronze medal!', 'Bingo! Silver medal!', 'Bingo! Gold medal!',
];

/* The games' questions and instructions that are always the same words. A
   line that changes in a game and not here simply goes back to the device
   voice, so this list can lag behind without breaking anything. */
const GAME_LINES = [
  'Find this word on your card', 'Read it out loud, then choose', 'Read it. Which picture is it?',
  'Listen, then build the word from its two parts.', 'Where does it split into two parts? Tap the gap.',
  'Pass along the line. Say each sound!', 'What word did you make? Shoot at it!',
  'Nearly! The green ones are right. Listen again and try the rest.',
  'How many did you see?', 'What number goes in the gap?', 'How many fans are going to the match?',
  'How many are left over?', 'Which team got the most votes?', 'How many fans voted altogether?',
  'How much money is this?', 'Which coin is worth more?', 'Which is cheaper?',
  'What time does the clock say?', 'What time is it?', 'What time is kick-off?', 'How long until kick-off?',
  'What shape is this?', 'What is this solid shape called?', 'Is this shirt the same on both sides of the line?',
  'Is the ball on the left or the right of the keeper?', 'Which square is the ball on?',
  'Is this corner a right angle? Or is it smaller, or bigger?',
  'The coach moved the shape. Was it a flip, a slide or a turn?',
  'Get a pawn to the other end. Tap a pawn, then where it goes.',
  'Pawn Wars! Get one of your pawns to the other end before the computer does.',
  'Is the white king in check? Can a black piece take him?',
  'The white king is in check. Tap the black piece giving check.',
  'The white king is in check. Move him to a safe square.',
  'White to move. Find the checkmate!', 'White to move. Find the move that checkmates the black king.',
];

/** who says it: the Australian voice, the Brazilian referee and teacher, or
    the Brazilian football commentator, who shouts */
export type Voice = 'en' | 'pt' | 'pt-commentator';

/** where each voice's id comes from */
export const VOICE_ENV: Record<Voice, string> = {
  en: 'ELEVENLABS_VOICE_EN', pt: 'ELEVENLABS_VOICE_PT', 'pt-commentator': 'ELEVENLABS_VOICE_PT_COMMENTATOR',
};

/** the language a voice speaks */
const languageOf = (voice: Voice): 'en' | 'pt' => (voice === 'en' ? 'en' : 'pt');

/** one clip: the words as written, and who says them */
export interface Clip { text: string; voice: Voice }

/** a game's lines, and the same in Portuguese, said by the teacher */
interface GameLines { en: () => readonly string[]; pt?: () => readonly string[] }

const both = (lines: () => readonly { en: string; pt: string }[]): GameLines =>
  ({ en: () => lines().map((l) => l.en), pt: () => lines().map((l) => l.pt) });

/** what each game says, by the name --game takes */
export const GAMES: Record<string, GameLines> = {
  /* where each place is, what it is called, and the directions */
  'world-map': { en: () => mapLines(), pt: () => mapLines('pt') },
  flags: { en: () => flagLines(), pt: () => flagLines('pt') },
  /* the states, their capitals, and the world's */
  capitals: { en: () => capitalLines((code) => country(code).name), pt: () => capitalLines((code) => country(code).name, (code) => country(code).pt) },
  treasure: { en: () => treasureLines(), pt: () => treasureLines('pt') },
  /* the pieces' questions (the facts are World Map's and Capital Cities') */
  jigsaw: { en: () => jigsawLines(), pt: () => jigsawLines('pt') },
  animals: { en: () => animalLines(), pt: () => animalLines('pt') },
  'football-ref': { en: () => footballLines(), pt: () => footballLines('pt') },
  space: { en: () => spaceLines(), pt: () => spaceLines('pt') },
  measure: { en: measureLines },
  chance: { en: chanceLines },
  coding: { en: codeLines },
  calendar: { en: calendarLines },
  orbits: { en: () => orbitLines(), pt: () => orbitLines('pt') },
  punctuation: { en: punctuationLines },
  english: { en: englishLines },
  science: { en: scienceLines },
  safety: { en: safetyLines },
  history: { en: () => historyLines(), pt: () => historyLines('pt') },
  music: { en: musicLines },
  food: { en: foodLines },
  verbs: { en: verbLines },
  rhyme: { en: rhymeLines },
  bins: { en: binLines },
  patterns: { en: patternLines },
  feelings: { en: sportLines },
  paint: { en: paintLines },
  mirror: { en: mirrorLines },
  'times-blocks': { en: blocksLines },
  formations: { en: formationLines },
  pixels: { en: pixelLines },
  'special-days': { en: dayLines },
  bells: { en: bellLines },
  sentences: { en: sentenceLines },
  'wow-words': { en: wowLines },
  /* the answers the 🔊 beside them says */
  answers: { en: heardAnswers },
  /* Futebol de Botão: the angle to hit, and what it was */
  angles: { en: angleLines },
  /* every word with its ending, and what is said after each answer */
  'word-parts': { en: partLines },
  /* every instruction, in phrases */
  'coach-says': { en: saysLines },
  /* each word, and its parts then the word */
  'big-words': { en: () => ALL_BIG_WORDS.flatMap((w) => [w.text, bigSaid(w)]) },
  /* every question and every answer, for every team it can pick */
  survey: { en: () => surveyLines(flagCountries().map((t) => t.name)) },
  /* the flat shapes and the shirts, then the solids' faces, edges and corners, and roll, stack or slide */
  shapes: { en: () => [...shapeLines(), ...solidLines()] },
  /* every chess game but Board Squares */
  chess: { en: chessLines },
  /* left and right, turns, corners and flips: not the moves along the grid */
  whiteboard: { en: whiteboardLines },
  /* Match Clock's days, months and seasons */
  'match-clock': { en: dayAndMonthLines },
  /* Short Hand, Long Hand's times, to five minutes */
  'clock-trainer': { en: timeLines },
  /* every times table sum, its answer and how to get there; the device voice says the Portuguese */
  sprint: { en: sprintLines },
  /* the hints of Word Search, Foosball Words and Sound Sort, said around a word with its own recording */
  hints: { en: () => [...Object.values(HELP_SAYS), ...Object.values(SPELL_SAYS), END_OR_INSIDE] },
  /* Read and Point's stories, a sentence and a word at a time, and Beat Your Time, which reads the same ones */
  stories: { en: () => [...storyLines(), ...beatLines()] },
  'flash-phrases': { en: phraseLines },
  /* everything the two referee games say */
  'bjj-ref': both(refereeLines),
  /* the questions: the ones with no weight in them */
  'weigh-in': both(weighLines),
};

/** every line the app says, once each, as it is said: no made-up words anywhere */
export function clips(): Clip[] {
  const out = new Map<string, Clip>();
  const add = (text: string, voice: Voice = 'en'): void => {
    const key = speakable(text);
    if (key && !out.has(key)) out.set(key, { text: text.trim(), voice });
  };

  for (const w of REAL_WORDS) add(w.text);
  for (const p of ALL_PHRASES) add(p.text);
  /* only f.real — f.silly is the made-up half of each family */
  for (const f of ALL_FAMILIES) for (const part of f.real) add(buildWord(f, part));
  /* the "as in" word of each sound, but never the sound's name on its own */
  for (const s of PRACTICE_SOUNDS) add(s.asIn);
  /* tricky words are spoken too, and being irregular is exactly why a
     recording beats the device voice on them */
  for (const w of ALL_SIGHT_WORDS) add(w.text);
  /* Word Search's themes: countries, planets and the rest, said when he taps
     one he cannot read yet */
  for (const t of THEMES) for (const w of t.words) add(w.shown);
  for (const line of [...UI_LINES, ...GAME_LINES]) add(line);
  /* every game in English first: a name spelt the same both ways is English */
  for (const g of Object.values(GAMES)) for (const line of g.en()) add(line);
  for (const g of Object.values(GAMES)) for (const line of g.pt?.() ?? []) add(line, 'pt');
  /* his name, as it is said at home: in the Brazilian voice */
  for (const n of RECORDED_NAMES) add(n, 'pt');

  /* the commentator, in English and in Portuguese, for every team */
  for (const line of EN_SAVES) add(line);
  add(enGoal());
  for (const t of TEAMS) if (real(t)) add(enGoal(t.name));
  for (const line of [...PT_SAVES, ...ptGoals()]) add(line, 'pt-commentator');
  for (const t of TEAMS) if (t.pt) for (const line of ptGoals(t.pt)) add(line, 'pt-commentator');
  /* and the cup, a post, a near miss and an own goal, which are the same for every team but the cup */
  for (const line of [...EN_POSTS, ...EN_CLOSE, ...EN_OWN_GOALS, enChampion()]) add(line);
  for (const t of TEAMS) if (real(t)) add(enChampion(t.name));
  for (const line of [...PT_CHAMPIONS, ...PT_POSTS, ...PT_CLOSE, ...PT_OWN_GOALS]) add(line, 'pt-commentator');

  return [...out.values()].sort(byText);
}

const byText = (a: Clip, b: Clip): number => speakable(a.text).localeCompare(speakable(b.text));

const recordedIds = (): Set<string> => new Set(readdirSync(OUT).filter((f) => f.endsWith('.mp3')).map((f) => f.slice(0, -4)));

/**
 * The recordings that say every line, those made already (`have`) and those
 * still to make. Most are a line whole. But "Yes! The bus is late." is the
 * same two sentences as "Listen again. The bus is late." and two more, so a
 * line not recorded yet that shares a sentence with another is made a
 * sentence at a time, each once, and the app plays one after the other
 * (recordingsOf in src/lib/audio.ts). One that shares nothing stays whole:
 * it costs the same and is said in one breath. So does the commentator, who
 * shouts a line in one go.
 */
export function recordings(have: ReadonlySet<string> = recordedIds(), lines: readonly Clip[] = clips()): Clip[] {
  const made = (text: string): boolean => have.has(clipId(text));
  const voiceOf = new Map(lines.map((c) => [speakable(c.text), c.voice]));
  const parts = (c: Clip): string[] => (c.voice === 'pt-commentator' || made(c.text) ? [c.text] : sentencesOf(c.text));
  /* how many lines each sentence is in, or said on its own in */
  const uses = new Map<string, number>();
  const keyOf = (text: string, voice: Voice): string => `${voice} ${speakable(text)}`;
  for (const c of lines) for (const s of parts(c)) uses.set(keyOf(s, c.voice), (uses.get(keyOf(s, c.voice)) ?? 0) + 1);

  const out = new Map<string, Clip>();
  for (const c of lines) {
    const each = parts(c);
    /* a file is named by its words alone, so a sentence the other language
       says too is not taken out of its line */
    const ours = each.every((s) => (voiceOf.get(speakable(s)) ?? c.voice) === c.voice);
    const shared = each.some((s) => (uses.get(keyOf(s, c.voice)) ?? 0) > 1 || made(s));
    for (const text of ours && shared ? each : [c.text]) {
      if (!out.has(speakable(text))) out.set(speakable(text), { text, voice: c.voice });
    }
  }
  return [...out.values()].sort(byText);
}

/** the recordings these games need, for doing one at a time */
export function forGames(names: readonly string[], list: readonly Clip[]): Clip[] {
  const unknown = names.filter((n) => !(n in GAMES));
  if (unknown.length) throw new Error(`no game called ${unknown.join(', ')}: the games are ${Object.keys(GAMES).join(', ')}`);
  const said = new Set(names.flatMap((n) => [...GAMES[n].en(), ...(GAMES[n].pt?.() ?? [])])
    .flatMap((line) => [line, ...sentencesOf(line)]).map(speakable));
  return list.filter((c) => said.has(speakable(c.text)));
}

/** who says what, in the list of what is still to record */
const VOICE_NAMES: Record<Voice, string> = {
  en: 'English (Stuart, Australian)', pt: 'Portuguese (Roberto Valença, Brazilian)', 'pt-commentator': 'The commentator (Nassif, Brazilian)',
};

/** recorded, but worth doing again: he wasn't happy with these. Kept here by
 * hand, and listed at the end of docs/to-record.md so they are not forgotten */
const TO_IMPROVE: { what: string; how: string }[] = [
  { what: 'The sounds on their own: o as in dog, u as in cup, oo as in moon, qu as in queen', how: '`npm run make:sounds` (public/audio/sounds/)' },
];

/**
 * What is still to record, as a page: every clip wanted with no file yet,
 * by voice, with what it costs. docs/to-record.md is this, so the next run
 * with credit knows what it is for; the content test checks it is current.
 */
export function toRecord(have: ReadonlySet<string> = recordedIds()): string {
  const todo = recordings(have).filter((c) => !have.has(clipId(c.text)));
  const chars = todo.reduce((n, c) => n + c.text.length + 1, 0);
  const out = [
    '# Still to record',
    '',
    'Made by `npm run make:audio -- --todo docs/to-record.md`; the content test checks it is up to date.',
    'Until a line is recorded the app says it in the device voice (and Coach Says says a whole instruction',
    'in the device voice until every phrase of it is recorded). A sentence several lines share is here once,',
    'on its own, and the app plays it in each of them. With credit, `npm run make:audio` records exactly',
    'these, with the voices in public/audio/README.md.',
    '',
    todo.length ? `**${todo.length} clips, about ${chars} characters.**` : '**Nothing: every line is recorded.**',
  ];
  for (const voice of Object.keys(VOICE_ENV) as Voice[]) {
    const mine = todo.filter((c) => c.voice === voice);
    if (!mine.length) continue;
    out.push('', `## ${VOICE_NAMES[voice]}: ${mine.length}`, '');
    for (const c of mine) out.push(`- ${c.text.replace(/([*_`\\[\]<>])/g, '\\$1')}`);
  }
  if (TO_IMPROVE.length) {
    out.push('', '## To improve: recorded, but worth doing again', '');
    for (const r of TO_IMPROVE) out.push(`- ${r.what}, with ${r.how}`);
  }
  return out.join('\n') + '\n';
}

/** what the content test checks against: every line the app says, by the key it looks it up with */
export function wanted(): string[] {
  return clips().map((c) => speakable(c.text));
}

/* ── ElevenLabs ─────────────────────────────────────────────────────────── */

type Env = Record<string, string | undefined>;

/** the request for one clip. A single word gets a full stop, so it is said
    as a statement and not as a question; one that leads into the next
    ("Listen:") is left open */
export function ttsRequest(clip: Clip, env: Env, voiceId?: string): { url: string; init: RequestInit } {
  const key = env.ELEVENLABS_API_KEY;
  if (!key) throw new Error('ELEVENLABS_API_KEY is not set: see public/audio/README.md');
  const voice = voiceId ?? env[VOICE_ENV[clip.voice]];
  if (!voice) throw new Error(`${VOICE_ENV[clip.voice]} is not set: pick one with --voices`);
  const format = env.ELEVENLABS_FORMAT ?? 'mp3_44100_64';
  const text = /[.!?…:]$/.test(clip.text) ? clip.text : `${clip.text}.`;
  const model = env.ELEVENLABS_MODEL ?? DEFAULT_MODEL;
  return {
    url: `${API}/text-to-speech/${encodeURIComponent(voice)}?output_format=${encodeURIComponent(format)}`,
    init: {
      method: 'POST',
      headers: { 'xi-api-key': key, 'content-type': 'application/json', accept: 'audio/mpeg' },
      body: JSON.stringify({
        text,
        model_id: model,
        /* a one-word clip gives the model little to tell the language by */
        ...(LANGUAGE_CODE_MODELS.has(model) ? { language_code: languageOf(clip.voice) } : {}),
        voice_settings: voiceSettings(model),
      }),
    },
  };
}

export const DEFAULT_MODEL = 'eleven_v4';

/** where a voice's audition goes: by model too, so two models can be compared */
const auditionDir = (voiceId: string): string => `${voiceId}-${process.env.ELEVENLABS_MODEL ?? DEFAULT_MODEL}`;

/** the models that take a language_code. Multilingual v2 does not (it works
    the language out from the text), so it is sent only where it is understood */
export const LANGUAGE_CODE_MODELS = new Set(['eleven_v4', 'eleven_v4_turbo', 'eleven_v3', 'eleven_flash_v2_5', 'eleven_turbo_v2_5']);

/** steady and clear rather than expressive. The v2 models also take a touch
    of slowness for a beginner reader; v3 and v4 take only stability and
    similarity, so nothing else is sent to them */
export function voiceSettings(model: string): Record<string, number | boolean> {
  if (/^eleven_v[34]/.test(model)) return { stability: 0.6, similarity_boost: 0.8 };
  return { stability: 0.6, similarity_boost: 0.8, style: 0, use_speaker_boost: true, speed: 0.9 };
}

/** what ElevenLabs says about a voice (GET /v1/voices/{id}), the parts that matter here */
export interface VoiceInfo {
  voice_id?: string;
  name?: string;
  labels?: Record<string, string | undefined>;
  verified_languages?: { language?: string; accent?: string; locale?: string }[];
}

/** why a voice may not read Portuguese, or null when it is Brazilian. It has
    to say so itself: a verified language of pt with a pt-BR locale or a
    Brazilian accent, or labels that say Brazilian */
export function brazilianProblem(v: VoiceInfo): string | null {
  const brazilian = (s?: string): boolean => !!s && /brazil|pt[-_]br/i.test(s);
  const verified = (v.verified_languages ?? []).filter((l) => /^pt/i.test(l.language ?? '') || /^pt/i.test(l.locale ?? ''));
  if (verified.some((l) => brazilian(l.locale) || brazilian(l.accent))) return null;
  const labels = v.labels ?? {};
  if (brazilian(labels.accent) || brazilian(labels.locale) || brazilian(labels.language)) return null;
  const found = [
    ...verified.map((l) => [l.language, l.accent, l.locale].filter(Boolean).join(' ')),
    ...Object.entries(labels).filter(([, x]) => x).map(([k, x]) => `${k}: ${x}`),
  ];
  return `${v.name ?? v.voice_id ?? 'this voice'} is not marked as Brazilian Portuguese (found ${found.length ? found.join('; ') : 'nothing about its language'})`;
}

async function voiceInfo(voiceId: string): Promise<VoiceInfo> {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) throw new Error('ELEVENLABS_API_KEY is not set');
  const res = await fetchRetrying(`${API}/voices/${encodeURIComponent(voiceId)}`, { headers: { 'xi-api-key': key } });
  if (!res.ok) throw new Error(`ElevenLabs answered ${res.status} for voice ${voiceId}: ${(await res.text()).slice(0, 300)}`);
  return await res.json() as VoiceInfo;
}

/** stops the run unless the voice is Brazilian */
async function mustBeBrazilian(voiceId: string): Promise<void> {
  const problem = brazilianProblem(await voiceInfo(voiceId));
  if (problem) throw new Error(`refusing to record Portuguese: ${problem}`);
}

/** fetch, waiting and trying again when the service is busy (429) or failing (5xx) */
export async function fetchRetrying(
  url: string, init: RequestInit, fetcher: typeof fetch = fetch, wait = (ms: number) => new Promise((r) => setTimeout(r, ms)),
): Promise<Response> {
  for (let attempt = 0; ; attempt += 1) {
    const res = await fetcher(url, init);
    if ((res.status !== 429 && res.status < 500) || attempt >= 4) return res;
    await wait(2000 * 2 ** attempt);
  }
}

/** how many clips are made at a time: fewer than any paid plan allows */
const AT_ONCE = 4;

/** does this for each of them, so many at a time. When one fails (out of
    credits, say) no more are started, and it is thrown once those under way
    have finished, since they are paid for */
export async function eachOf<T>(list: readonly T[], atOnce: number, work: (item: T) => Promise<void>): Promise<void> {
  let next = 0;
  const failed: unknown[] = [];
  const worker = async (): Promise<void> => {
    while (next < list.length && !failed.length) {
      const item = list[next];
      next += 1;
      try { await work(item); } catch (err) { failed.push(err); }
    }
  };
  await Promise.all(Array.from({ length: atOnce }, worker));
  if (failed.length) throw failed[0];
}

async function speak(clip: Clip, voiceId?: string): Promise<Uint8Array> {
  const { url, init } = ttsRequest(clip, process.env, voiceId);
  const res = await fetchRetrying(url, init);
  if (!res.ok) throw new Error(`ElevenLabs answered ${res.status} for "${clip.text}": ${(await res.text()).slice(0, 300)}`);
  return new Uint8Array(await res.arrayBuffer());
}

/** the voices this key can use, and some Australian ones from the library */
async function listVoices(): Promise<void> {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) throw new Error('ELEVENLABS_API_KEY is not set');
  const headers = { 'xi-api-key': key };
  const mine = await (await fetchRetrying(`${API}/voices`, { headers })).json() as { voices?: { voice_id: string; name: string; labels?: Record<string, string> }[] };
  const rows = (mine.voices ?? []).map((v) => ({ id: v.voice_id, name: v.name, labels: Object.values(v.labels ?? {}).join(', ') }));
  rows.sort((a, b) => Number(/austral/i.test(b.labels)) - Number(/austral/i.test(a.labels)));
  console.log('Your voices (Australian first):');
  for (const r of rows) console.log(`  ${r.id}  ${r.name}  ${r.labels}`);
  const shared = await (await fetchRetrying(`${API}/shared-voices?page_size=20&search=australian`, { headers })).json() as { voices?: { voice_id: string; name: string; accent?: string; description?: string }[] };
  console.log('\nAustralian voices in the library (add one to your voices to use it):');
  for (const v of shared.voices ?? []) console.log(`  ${v.voice_id}  ${v.name}  ${v.accent ?? ''}  ${(v.description ?? '').slice(0, 60)}`);
}

/** a few words that show a voice off: short and long vowels, a tricky word, a name, a sentence */
const AUDITION = ['rain', 'ship', 'thumb', 'the', 'said', 'kangaroo', 'Brazil', 'a big bug', 'Well done!', 'Goooal for Australia!'];

/** and in Portuguese, from the lines the games say: the referee and
    Weigh-In's teacher */
export function ptAudition(): string[] {
  return [
    ...refereeLines().slice(0, 3).map((l) => l.pt),
    ...weighLines().map((l) => l.pt).filter((l) => /1 quilo\?$/.test(l)).slice(0, 1),
  ];
}

/** and the commentator's */
export function commentatorAudition(): string[] {
  return [ptGoals('do Brasil')[0], PT_SAVES[1], ptGoals()[1]];
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const flag = (name: string): string | null => {
    const at = args.indexOf(name);
    return at >= 0 ? args[at + 1] ?? '' : null;
  };

  if (args.includes('--voices')) { await listVoices(); return; }

  for (const [option, voice, lines] of [
    ['--audition-pt', 'pt', ptAudition()], ['--audition-commentator', 'pt-commentator', commentatorAudition()],
  ] as const) {
    const ids = flag(option);
    if (ids === null) continue;
    for (const voiceId of ids.split(',').filter(Boolean)) {
      const problem = brazilianProblem(await voiceInfo(voiceId));
      if (problem) { console.log(`  ${voiceId}: skipped, ${problem}`); continue; }
      const dir = join(process.cwd(), 'audition', auditionDir(voiceId));
      mkdirSync(dir, { recursive: true });
      for (const [i, text] of lines.entries()) {
        writeFileSync(join(dir, `${voice}-${i + 1}.mp3`), await speak({ text, voice }, voiceId));
      }
      console.log(`  ${voiceId}: ${lines.length} lines in audition/${auditionDir(voiceId)}: ${lines.join(' | ')}`);
    }
    return;
  }

  const audition = flag('--audition');
  if (audition !== null) {
    for (const voiceId of audition.split(',').filter(Boolean)) {
      const dir = join(process.cwd(), 'audition', auditionDir(voiceId));
      mkdirSync(dir, { recursive: true });
      for (const text of AUDITION) writeFileSync(join(dir, `${text.replace(/[^\w ]/g, '').trim()}.mp3`), await speak({ text, voice: 'en' }, voiceId));
      console.log(`  ${voiceId}: ${AUDITION.length} words in audition/${auditionDir(voiceId)}`);
    }
    return;
  }

  const already = recordedIds();
  let list = recordings(already);
  const listTo = flag('--list');
  if (listTo) {
    writeFileSync(resolve(listTo), list.map((c) => `${c.voice}\t${c.text}`).join('\n') + '\n');
    console.log(`${list.length} clips written to ${listTo}`);
    return;
  }
  const only = flag('--only');
  if (only) list = list.filter((c) => speakable(c.text) === speakable(only));
  const games = flag('--game');
  if (games) list = forGames(games.split(',').filter(Boolean), list);
  const voices = flag('--voice');
  if (voices) {
    const asked = voices.split(',').filter(Boolean);
    const unknown = asked.filter((v) => !(v in VOICE_ENV));
    if (unknown.length) throw new Error(`no voice called ${unknown.join(', ')}: the voices are ${Object.keys(VOICE_ENV).join(', ')}`);
    list = list.filter((c) => asked.includes(c.voice));
  }

  mkdirSync(OUT, { recursive: true });
  const todo = list.filter((c) => !already.has(clipId(c.text)));

  const seconds = list.reduce((n, c) => n + (c.text.includes(' ') ? 1.4 : 0.7), 0);
  const chars = todo.reduce((n, c) => n + c.text.length + 1, 0);
  console.log(`${list.length} clips wanted, ${already.size} already recorded, ${todo.length} to do`);
  console.log(`about ${Math.round(seconds)}s of audio, roughly ${(seconds * 8 / 1024).toFixed(1)} MB at 64 kbps`);
  console.log(`about ${chars} characters to record, on ${process.env.ELEVENLABS_MODEL ?? DEFAULT_MODEL} (credits per character depend on the model and the plan)\n`);

  /* a collision would mean one word playing another word's recording, which
     is the sort of thing nobody reports and everybody notices */
  const byId = new Map<string, string>();
  for (const c of list) {
    const id = clipId(c.text);
    const clash = byId.get(id);
    if (clash) throw new Error(`"${c.text}" and "${clash}" both hash to ${id}: change clipId`);
    byId.set(id, c.text);
  }

  const todoTo = flag('--todo');
  if (todoTo) {
    writeFileSync(resolve(todoTo), toRecord(already));
    console.log(`${todo.length} clips still to record, written to ${todoTo}`);
    return;
  }

  if (args.includes('--dry')) {
    for (const c of todo.slice(0, 40)) console.log(' ', clipId(c.text), c.voice, c.text);
    if (todo.length > 40) console.log(`  … and ${todo.length - 40} more`);
    return;
  }

  for (const voice of ['pt', 'pt-commentator'] as const) {
    if (!todo.some((c) => c.voice === voice)) continue;
    const id = process.env[VOICE_ENV[voice]];
    if (!id) throw new Error(`${VOICE_ENV[voice]} is not set: pick one with --voices`);
    await mustBeBrazilian(id);
  }

  let made = 0;
  try {
    await eachOf(todo, AT_ONCE, async (c) => {
      writeFileSync(join(OUT, `${clipId(c.text)}.mp3`), await speak(c));
      made += 1;
      if (made % 50 === 0) console.log(`  ${made} of ${todo.length}`);
    });
  } finally {
    /* the manifest is what the app reads: it plays a clip only for a string
       listed here, and speaks everything else. Written even when a run
       stops part-way (out of credits, say), so what was made is used */
    const shipped = [...recordedIds()];
    writeFileSync(join(OUT, 'clips.json'), JSON.stringify(shipped.sort()));
    console.log(`\nrecorded ${made}, manifest lists ${shipped.length}`);
  }
}

/* only when run as a command. The content test imports wanted() from here,
   and an import must not start recording anything. */
const runDirectly = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (runDirectly) {
  main().catch((err) => { console.error(String(err instanceof Error ? err.message : err)); process.exit(1); });
}

/* Every game, once.
 *
 * Adding a game used to mean editing five lists that had to agree: the routes
 * in main.ts, the tiles on the home screen, the ladders on the grown-ups
 * page, and the lists in two of the tests. They did drift — the offline test
 * and the leaving-a-game test had stopped at the 32 games there were when
 * they were written. Now a game is one entry here, and the routes, the
 * tiles, the progress card and the tests are all made from this list.
 *
 * Each game's code is loaded when it is first opened, rather than all of it
 * up front, so the home screen comes up sooner; the offline worker caches
 * every game's file anyway, so they all still open with no signal. */

import type { Mount } from '../lib/router';
import {
  BENCH_STEPS, BOARD_STEPS, BUS_STEPS, CLOCK_STEPS, DRILL_STEPS, FACT_STEPS, FLASH_STEPS, FRACTION_STEPS, HANDS_STEPS, JUMP_STEPS, KIOSK_STEPS, LINE_STEPS, LINEUP_STEPS, SHAPE_STEPS, SKIP_STEPS, SUM_STEPS, SURVEY_STEPS, TIMES_STEPS, type Step,
} from '../content/maths';
import { MATCH_STEPS, REF_STEPS, SIGNAL_STEPS, WEIGH_STEPS } from '../content/bjj';
import { SAYS_STEPS } from '../content/coach-says';
import { BIG_STEPS } from '../content/big-words';
import { SEARCH_STEPS } from '../content/word-search';
import { FOOS_STEPS } from '../content/foosball';
import { PHRASE_STEPS } from '../content/flash-phrases';
import { PART_STEPS } from '../content/word-parts';
import { VERB_STEPS } from '../content/verbs';
import { RHYME_STEPS } from '../content/rhyme';
import { BOTAO_STEPS } from '../content/botao';
import { BALL_STEPS, CAPTURE_STEPS, CHECK_STEPS, MATE_STEPS, PAWN_STEPS, PIECE_STEPS, SETUP_STEPS, SQUARE_STEPS } from '../content/chess';
import { MAP_STEPS } from '../content/world';
import { FLAG_STEPS } from '../content/flags';
import { CAPITAL_STEPS } from '../content/capitals';
import { TREASURE_STEPS } from '../content/treasure';
import { JIGSAW_STEPS } from '../content/jigsaw';
import { ANIMAL_STEPS } from '../content/animals';
import { FOOTBALL_STEPS } from '../content/football-rules';
import { SPACE_STEPS } from '../content/space';
import { MEASURE_STEPS } from '../content/measure';
import { CHANCE_STEPS } from '../content/chance';
import { CODE_STEPS } from '../content/coding';
import { CALENDAR_STEPS } from '../content/calendar';
import { ORBIT_STEPS } from '../content/orbits';
import { PUNCTUATION_STEPS } from '../content/punctuation';
import { STORY_STEPS, WORDS_STEPS, WORD_STEPS } from '../content/english';
import { FORCE_STEPS, LIFE_STEPS, MATERIAL_STEPS, WEATHER_STEPS } from '../content/science';
import { HISTORY_STEPS } from '../content/history';
import { MUSIC_STEPS } from '../content/music';
import { FOOD_STEPS } from '../content/food';
import { BIN_STEPS } from '../content/bins';
import { PATTERN_STEPS } from '../content/patterns';
import { SPORT_STEPS } from '../content/feelings';
import { SAFETY_STEPS } from '../content/safety';
import { PAINT_STEPS } from '../content/paint';
import { FORMATION_STEPS } from '../content/formations';
import { PIXEL_STEPS } from '../content/pixels';
import { DAY_STEPS } from '../content/celebrations';
import { BELL_STEPS } from '../content/bells';
import { SENTENCE_STEPS } from '../content/sentences';
import { WOW_STEPS } from '../content/wow-words';
import { MIRROR_STEPS } from '../content/mirror';
import { BLOCKS_STEPS } from '../content/times-blocks';

export type Section = 'reading' | 'writing' | 'maths' | 'geography' | 'space' | 'science' | 'history' | 'coding' | 'music' | 'art' | 'health' | 'bjj' | 'football' | 'chess';

export const SECTIONS: { id: Section; title: string }[] = [
  { id: 'reading', title: 'Reading and spelling' },
  { id: 'writing', title: 'Handwriting' },
  { id: 'maths', title: 'Maths' },
  { id: 'geography', title: 'Geography 🌏' },
  { id: 'space', title: 'Space 🪐' },
  { id: 'science', title: 'Science 🔬' },
  { id: 'history', title: 'History 🕰️' },
  { id: 'coding', title: 'Coding 🤖' },
  { id: 'music', title: 'Music 🎵' },
  { id: 'art', title: 'Art 🎨' },
  { id: 'health', title: 'Health 🍎' },
  { id: 'bjj', title: 'Jiu-jitsu 🥋' },
  { id: 'football', title: 'Football ⚽' },
  { id: 'chess', title: 'Chess ♟️' },
];

export interface Game {
  /** its address, #/path, and its id wherever the app keeps something for it */
  path: string;
  /** the name on its tile */
  name: string;
  emoji: string;
  /** a picture to show in place of the emoji, for a game no emoji draws: a
      file in public/, so the catalog stays plain data the tests can read */
  art?: string;
  /** the line under the name, saying what he does */
  what: string;
  tone: string;
  section: Section;
  /** the steps it climbs, for the grown-ups' progress card; every maths and
      jiu-jitsu game has one (a test checks) */
  ladder?: readonly Step[];
  /** its code, fetched the first time it is opened */
  load: () => Promise<{ mount: Mount }>;
}

export const GAMES: Game[] = [
  { path: 'memory-match', name: 'Memory Match', emoji: '🃏', what: 'Find the pairs', tone: '#E4572E', section: 'reading',
    load: () => import('./sound-match') },
  { path: 'bingo', name: 'Bingo', emoji: '🎯', what: 'Find the word you hear', tone: '#3D8FCB', section: 'reading',
    load: () => import('./sound-bingo') },
  { path: 'sound-sort', name: 'Sound Sort', emoji: '🗂️', what: 'Drop it in the right bin', tone: '#79D3B0', section: 'reading',
    load: () => import('./sound-sort') },
  { path: 'word-builder', name: 'Word Builder', emoji: '🧱', what: 'Swap a part, make a word', tone: '#F3B229', section: 'reading',
    load: () => import('./word-builder') },
  { path: 'roll-and-read', name: 'Roll & Read', emoji: '🎲', what: 'Roll it, read it out loud', tone: '#A87FD1', section: 'reading',
    load: () => import('./roll-and-read') },
  { path: 'real-or-silly', name: 'Real or Silly?', emoji: '🤪', what: 'Is it a word or not?', tone: '#EF7A5A', section: 'reading',
    load: () => import('./real-or-silly') },
  { path: 'sentence-smash', name: 'Sentence Smash', emoji: '💥', what: 'Build a silly sentence', tone: '#2FB5B5', section: 'reading',
    load: () => import('./sentence-smash') },
  { path: 'same-sound', name: 'Same Sound, Two Ways', emoji: '🪞', what: 'Hear it, then spell it', tone: '#C77DBB', section: 'reading',
    load: () => import('./same-sound') },
  { path: 'tricky-words', name: 'Tricky Words', emoji: '🧠', what: 'Look, then find it again', tone: '#E8705A', section: 'reading',
    load: () => import('./tricky-words') },
  { path: 'read-and-point', name: 'Read and Point', emoji: '👉', what: 'Find the sight words in a story', tone: '#5E8FD6', section: 'reading',
    load: () => import('./read-and-point') },
  { path: 'beat-your-time', name: 'Beat Your Time', emoji: '⏱️', what: 'Read a story three times, faster each time', tone: '#D2663C', section: 'reading',
    load: () => import('./beat-your-time') },
  { path: 'sound-rocket', name: 'Sound Rocket', emoji: '🚀', what: 'Catch the sound, dodge the rest', tone: '#5B8DEF', section: 'reading',
    load: () => import('./sound-rocket') },
  { path: 'penalty-shootout', name: 'Penalty Shootout', emoji: '⚽', what: 'Read the word, beat the keeper', tone: '#4CAF6E', section: 'reading',
    load: () => import('./penalty-shootout') },
  { path: 'pass-and-shoot', name: 'Pass and Shoot', emoji: '🥅', what: 'Say each sound, then shoot', tone: '#E0A43A', section: 'reading',
    load: () => import('./pass-and-shoot') },
  { path: 'be-the-commentator', name: 'Be the Commentator', emoji: '🎙️', what: 'Read it like you mean it', tone: '#D9534F', section: 'reading',
    load: () => import('./be-the-commentator') },
  { path: 'build-the-word', name: 'Build the Word', emoji: '🔤', what: 'Hear it, then spell it', tone: '#6C8CD5', section: 'reading',
    load: () => import('./build-the-word') },
  { path: 'coach-says', name: 'Coach Says', emoji: '📣', what: 'Read it, then do it', tone: '#E07A3C', section: 'reading', ladder: SAYS_STEPS,
    load: () => import('./coach-says') },
  { path: 'big-words', name: 'Big Words', emoji: '🐘', what: 'Long words in two parts', tone: '#8C7BD1', section: 'reading', ladder: BIG_STEPS,
    load: () => import('./big-words') },
  { path: 'word-search', name: 'Word Search', emoji: '🔎', what: 'Find the hidden words', tone: '#3E9E8F', section: 'reading', ladder: SEARCH_STEPS,
    load: () => import('./word-search') },
  { path: 'foosball-words', name: 'Foosball Words', emoji: '🕹️', what: 'Slide the rods, spell the word', tone: '#2E8F52', section: 'reading', ladder: FOOS_STEPS,
    load: () => import('./foosball-words') },
  { path: 'flash-phrases', name: 'Flash Phrases', emoji: '📸', what: 'Read it at a glance', tone: '#5E7FC0', section: 'reading', ladder: PHRASE_STEPS,
    load: () => import('./flash-phrases') },
  { path: 'word-parts', name: 'Word Parts', emoji: '🧩', what: 'Endings and fronts: jump·ing, un·happy', tone: '#C0679A', section: 'reading', ladder: PART_STEPS,
    load: () => import('./word-parts') },
  { path: 'rhyme-time', name: 'Rhyme Time', emoji: '🎤', what: 'Cat, hat, mat: words that end the same', tone: '#9A6FC2', section: 'reading', ladder: RHYME_STEPS,
    load: () => import('./rhyme-time') },
  { path: 'match-report', name: 'Match Report', emoji: '📰', what: 'Today I run, yesterday I ran', tone: '#4F7FA8', section: 'reading', ladder: VERB_STEPS,
    load: () => import('./match-report') },
  { path: 'punctuation-ref', name: 'Punctuation Ref', emoji: '🟨', what: 'Capitals, full stops, ? and !, commas', tone: '#C9A227', section: 'reading', ladder: PUNCTUATION_STEPS,
    load: () => import('./punctuation-ref') },
  { path: 'word-positions', name: 'Word Positions', emoji: '🧱', what: 'Naming, doing and describing words', tone: '#5B6FB5', section: 'reading', ladder: WORD_STEPS,
    load: () => import('./word-positions') },
  { path: 'opposites', name: 'Opposites and Same', emoji: '🔁', what: 'Hot and cold, fast and quick, foot + ball', tone: '#B5527A', section: 'reading', ladder: WORDS_STEPS,
    load: () => import('./opposites') },
  { path: 'story-order', name: 'Story Order', emoji: '📚', what: 'First, next, last; who and where', tone: '#7A8C3E', section: 'reading', ladder: STORY_STEPS,
    load: () => import('./story-order') },
  { path: 'trace-it', name: 'Trace It', emoji: '✏️', what: 'Start at the dot, follow the arrow', tone: '#4FB0C6', section: 'writing',
    load: () => import('./trace-it') },
  { path: 'tall-small-tail', name: 'Tall, Small, Tail', emoji: '🦒', what: 'Where does it sit on the lines?', tone: '#B5895A', section: 'writing',
    load: () => import('./tall-small-tail') },
  { path: 'build-a-sentence', name: 'Build a Sentence', emoji: '📝', what: 'Hear it, then put the words in order', tone: '#3E7CB1', section: 'writing', ladder: SENTENCE_STEPS,
    load: () => import('./build-a-sentence') },
  { path: 'wow-words', name: 'Wow Words', emoji: '🤩', what: 'Whispered, raced, huge: better than said, went, big', tone: '#C0577A', section: 'writing', ladder: WOW_STEPS,
    load: () => import('./wow-words') },
  { path: 'flash-count', name: 'Flash Count', emoji: '⚡', what: 'Look quickly: how many?', tone: '#F08A4B', section: 'maths', ladder: FLASH_STEPS,
    load: () => import('./flash-count') },
  { path: 'off-the-bench', name: 'Off the Bench', emoji: '🧤', what: 'How many more make 10?', tone: '#3FA07A', section: 'maths', ladder: BENCH_STEPS,
    load: () => import('./off-the-bench') },
  { path: 'scoreboard-sums', name: 'Scoreboard Sums', emoji: '🏟️', what: 'Goals in, goals out', tone: '#5AA0DC', section: 'maths', ladder: SUM_STEPS,
    load: () => import('./scoreboard-sums') },
  { path: 'number-line-penalty', name: 'Number Line Penalty', emoji: '🥅', what: 'Kick it to the number', tone: '#A87FD1', section: 'maths', ladder: LINE_STEPS,
    load: () => import('./number-line-penalty') },
  { path: 'team-buses', name: 'Team Buses', emoji: '🚌', what: 'Ten fans fill a bus', tone: '#E4B73E', section: 'maths', ladder: BUS_STEPS,
    load: () => import('./team-buses') },
  { path: 'keepy-uppy', name: 'Keepy-Uppy Count', emoji: '🤹', what: 'Count in 2s, 5s and 10s, then to 9s', tone: '#7CB342', section: 'maths', ladder: SKIP_STEPS,
    load: () => import('./keepy-uppy') },
  { path: 'training-drills', name: 'Training Drills', emoji: '🏋️', what: 'Equal groups and rows', tone: '#D9822B', section: 'maths', ladder: DRILL_STEPS,
    load: () => import('./training-drills') },
  { path: 'foosball-line-up', name: 'Foosball Line-Up', emoji: '🎛️', what: 'A goalie, 2, 5 and 3: how many?', tone: '#2E7D5B', section: 'maths', ladder: LINEUP_STEPS,
    load: () => import('./foosball-line-up') },
  { path: 'times-table-blocks', name: 'Times Table Blocks', emoji: '🟦', what: 'Tap the table, see the blocks', tone: '#4C7FC4', section: 'maths', ladder: BLOCKS_STEPS,
    load: () => import('./times-table-blocks') },
  { path: 'times-table-sprint', name: 'Times Table Sprint', emoji: '⏱️', what: 'Times tables to 12 × 12, by heart', tone: '#C2543A', section: 'maths', ladder: TIMES_STEPS,
    load: () => import('./times-table-sprint') },
  { path: 'half-time-oranges', name: 'Half-Time Oranges', emoji: '🍊', what: 'Halves, quarters, eighths', tone: '#F28C28', section: 'maths', ladder: FRACTION_STEPS,
    load: () => import('./half-time-oranges') },
  { path: 'jump-line', name: 'Jump Line', emoji: '🐸', what: 'Make the jumps, find the answer', tone: '#4FA3A5', section: 'maths', ladder: JUMP_STEPS,
    load: () => import('./jump-line') },
  { path: 'match-clock', name: 'Match Clock', emoji: '⏰', what: 'What time is kick-off?', tone: '#7A8CC4', section: 'maths', ladder: CLOCK_STEPS,
    load: () => import('./match-clock') },
  { path: 'fixture-calendar', name: 'Fixture Calendar', emoji: '📅', what: 'Days, months, and how long until the match', tone: '#B5523B', section: 'maths', ladder: CALENDAR_STEPS,
    load: () => import('./fixture-calendar') },
  { path: 'measure-the-pitch', name: 'Measure the Pitch', emoji: '📏', what: 'Boots, rulers, squares and cups', tone: '#3E8E5A', section: 'maths', ladder: MEASURE_STEPS,
    load: () => import('./measure-the-pitch') },
  { path: 'pick-a-bib', name: 'Pick a Bib', emoji: '🎽', what: 'Certain, likely, unlikely, impossible', tone: '#C98F14', section: 'maths', ladder: CHANCE_STEPS,
    load: () => import('./pick-a-bib') },
  { path: 'clock-trainer', name: 'Short Hand, Long Hand', emoji: '🕰️', what: 'Move the hands, read the time', tone: '#D25A44', section: 'maths', ladder: HANDS_STEPS,
    load: () => import('./clock-trainer') },
  { path: 'fan-survey', name: 'Fan Survey', emoji: '📊', what: 'Count the votes, read the graph', tone: '#C46AA0', section: 'maths', ladder: SURVEY_STEPS,
    load: () => import('./fan-survey') },
  { path: 'fact-family', name: 'Fact Family Formation', emoji: '👨‍👩‍👦', what: 'Know one fact, know them all', tone: '#5C8D4E', section: 'maths', ladder: FACT_STEPS,
    load: () => import('./fact-family') },
  { path: 'kit-shapes', name: 'Kit and Ball Shapes', emoji: '🔷', what: 'Circles, cones and hexagons', tone: '#5B7FD1', section: 'maths', ladder: SHAPE_STEPS,
    load: () => import('./kit-shapes') },
  { path: 'kit-patterns', name: 'Kit Patterns', emoji: '🎽', what: 'Red, blue, red, blue… what comes next?', tone: '#C2577A', section: 'maths', ladder: PATTERN_STEPS,
    load: () => import('./kit-patterns') },
  { path: 'coach-whiteboard', name: "Coach's Whiteboard", emoji: '📋', what: 'Left, right, and turns', tone: '#6E7D8C', section: 'maths', ladder: BOARD_STEPS,
    load: () => import('./coach-whiteboard') },
  { path: 'futebol-de-botao', name: 'Futebol de Botão', emoji: '🔘', art: 'icons/futebol-de-botao.svg', what: 'Flick the button, aim through the ball', tone: '#3B8D4A', section: 'maths', ladder: BOTAO_STEPS,
    load: () => import('./futebol-de-botao') },
  { path: 'ice-cream-van', name: 'Ice Cream Van', emoji: '🍦', what: 'Pay with Aussie coins', tone: '#E58FB3', section: 'maths', ladder: KIOSK_STEPS,
    load: () => import('./ice-cream-van') },
  { path: 'world-map', name: 'World Map', emoji: '🗺️', what: 'Continents and oceans', tone: '#3B82B8', section: 'geography', ladder: MAP_STEPS,
    load: () => import('./world-map') },
  { path: 'flags', name: 'Flags of the World', emoji: '🎌', what: 'Which flag is which country?', tone: '#C24B3A', section: 'geography', ladder: FLAG_STEPS,
    load: () => import('./flags') },
  { path: 'capitals', name: 'Capital Cities', emoji: '🏛️', what: 'Sydney, Canberra and the world', tone: '#8C6A3F', section: 'geography', ladder: CAPITAL_STEPS,
    load: () => import('./capitals') },
  { path: 'treasure-map', name: 'Treasure Map', emoji: '🧭', what: 'Map squares, keys and compass points', tone: '#B07A3A', section: 'geography', ladder: TREASURE_STEPS,
    load: () => import('./treasure-map') },
  { path: 'map-jigsaw', name: 'Map Jigsaw', emoji: '🧩', what: 'Continents and states back in place', tone: '#4D7FB8', section: 'geography', ladder: JIGSAW_STEPS,
    load: () => import('./map-jigsaw') },
  { path: 'animals', name: 'Animals of the World', emoji: '🦘', what: 'Who lives where?', tone: '#5E8C3A', section: 'geography', ladder: ANIMAL_STEPS,
    load: () => import('./animals') },
  { path: 'solar-system', name: 'Solar System', emoji: '🪐', what: 'The planets, and Mystery Planet', tone: '#3A4FA8', section: 'space', ladder: SPACE_STEPS,
    load: () => import('./solar-system') },
  { path: 'code-the-striker', name: 'Code the Striker', emoji: '🤖', what: 'Line up the arrows, then press Go', tone: '#2F7D5B', section: 'coding', ladder: CODE_STEPS,
    load: () => import('./code-the-striker') },
  { path: 'pixel-code', name: 'Pixel Code', emoji: '🟩', what: 'A picture written as numbers', tone: '#2F8F5B', section: 'coding', ladder: PIXEL_STEPS,
    load: () => import('./pixel-code') },
  { path: 'orbits', name: 'Orbits', emoji: '🌙', what: 'Round the Sun, and the Moon round the Earth', tone: '#2E3F7F', section: 'space', ladder: ORBIT_STEPS,
    load: () => import('./orbits') },
  { path: 'push-or-pull', name: 'Push or Pull', emoji: '🫸', what: 'Forces: push, pull, and what they do', tone: '#C2603A', section: 'science', ladder: FORCE_STEPS,
    load: () => import('./push-or-pull') },
  { path: 'life-cycles', name: 'Life Cycles', emoji: '🐣', what: 'Living things grow and change', tone: '#4F9A4A', section: 'science', ladder: LIFE_STEPS,
    load: () => import('./life-cycles') },
  { path: 'made-for-the-job', name: 'Made for the Job', emoji: '🧥', what: 'Materials and what they are good for', tone: '#7D6A4F', section: 'science', ladder: MATERIAL_STEPS,
    load: () => import('./made-for-the-job') },
  { path: 'dress-for-the-weather', name: 'Dress for the Weather', emoji: '🌦️', what: 'Weather, sun safety and seasons', tone: '#3E86B5', section: 'science', ladder: WEATHER_STEPS,
    load: () => import('./dress-for-the-weather') },
  { path: 'bin-sort', name: 'Bin Sort', emoji: '♻️', what: 'Yellow, green or red: which bin?', tone: '#5E8C2F', section: 'science', ladder: BIN_STEPS,
    load: () => import('./bin-sort') },
  { path: 'then-and-now', name: 'Then and Now', emoji: '🕰️', what: 'Long ago or today? How things changed', tone: '#8A6A3E', section: 'history', ladder: HISTORY_STEPS,
    load: () => import('./then-and-now') },
  { path: 'special-days', name: 'Special Days', emoji: '🎉', what: 'Celebrations and days we remember', tone: '#B5563E', section: 'history', ladder: DAY_STEPS,
    load: () => import('./special-days') },
  { path: 'copy-the-chant', name: 'Copy the Chant', emoji: '👏', what: 'Keep the beat, clap it back, loud or soft', tone: '#9C3D6E', section: 'music', ladder: MUSIC_STEPS,
    load: () => import('./copy-the-chant') },
  { path: 'echo-bells', name: 'Echo Bells', emoji: '🔔', what: 'Listen to the tune, then play it back', tone: '#7A4FB5', section: 'music', ladder: BELL_STEPS,
    load: () => import('./echo-bells') },
  { path: 'mix-the-kit', name: 'Mix the Kit', emoji: '🎨', what: 'Red and yellow make… mix paint for a kit', tone: '#B5486B', section: 'art', ladder: PAINT_STEPS,
    load: () => import('./mix-the-kit') },
  { path: 'mirror-kit', name: 'Mirror Kit', emoji: '🪞', what: 'Paint the other half, like a mirror', tone: '#3D8FCB', section: 'art', ladder: MIRROR_STEPS,
    load: () => import('./mirror-kit') },
  { path: 'fuel-for-the-match', name: 'Fuel for the Match', emoji: '🍎', what: 'Food groups, everyday and sometimes foods', tone: '#3F8A3A', section: 'health', ladder: FOOD_STEPS,
    load: () => import('./fuel-for-the-match') },
  { path: 'good-sport', name: 'Good Sport', emoji: '🤝', what: 'Feelings, teammates and fair play', tone: '#3A7CA5', section: 'health', ladder: SPORT_STEPS,
    load: () => import('./good-sport') },
  { path: 'who-can-help', name: 'Who Can Help?', emoji: '🆘', what: 'Who to ask, what to do, when to call 000', tone: '#B8463A', section: 'health', ladder: SAFETY_STEPS,
    load: () => import('./who-can-help') },
  { path: 'refs-call', name: "Ref's Call", emoji: '🥋', what: 'Jiu-jitsu points', tone: '#3E6FB0', section: 'bjj', ladder: REF_STEPS,
    load: () => import('./refs-call') },
  { path: 'match-maths', name: 'Match Maths', emoji: '🏅', what: 'Add up the jiu-jitsu match', tone: '#2F6FC4', section: 'bjj', ladder: MATCH_STEPS,
    load: () => import('./match-maths') },
  { path: 'weigh-in', name: 'Weigh-In', emoji: '⚖️', what: 'Heavier, lighter, kilograms, grams', tone: '#4A7FA8', section: 'bjj', ladder: WEIGH_STEPS,
    load: () => import('./weigh-in') },
  { path: 'refs-signals', name: "Ref's Signals", emoji: '🙌', what: "Read the referee's hands", tone: '#5A6FB8', section: 'bjj', ladder: SIGNAL_STEPS,
    load: () => import('./refs-signals') },
  { path: 'football-ref', name: 'Football Ref', emoji: '🟨', what: 'Throw-in, penalty or offside?', tone: '#2E8F52', section: 'football', ladder: FOOTBALL_STEPS,
    load: () => import('./football-ref') },
  { path: 'formation-coach', name: 'Formation Coach', emoji: '🏃', what: 'Who plays where, and the sums in 4-4-2', tone: '#2E7D4F', section: 'football', ladder: FORMATION_STEPS,
    load: () => import('./formation-coach') },
  { path: 'chess-pieces', name: 'Meet the Pieces', emoji: '♟️', what: 'How each chess piece moves', tone: '#769656', section: 'chess', ladder: PIECE_STEPS,
    load: () => import('./chess-pieces') },
  { path: 'chess-balls', name: 'Collect the Balls', emoji: '🐴', what: 'One piece, every ball, fewest moves', tone: '#5E7F45', section: 'chess', ladder: BALL_STEPS,
    load: () => import('./chess-balls') },
  { path: 'chess-squares', name: 'Board Squares', emoji: '🔡', what: 'Every square has a name: e4', tone: '#6B7FA8', section: 'chess', ladder: SQUARE_STEPS,
    load: () => import('./chess-squares') },
  { path: 'chess-setup', name: 'Set Up the Board', emoji: '🏰', what: 'Every piece on its square', tone: '#9A7B4F', section: 'chess', ladder: SETUP_STEPS,
    load: () => import('./chess-setup') },
  { path: 'chess-capture', name: 'Capture!', emoji: '⚔️', what: 'Take a piece, the free one, the best one', tone: '#8A6A3B', section: 'chess', ladder: CAPTURE_STEPS,
    load: () => import('./chess-capture') },
  { path: 'chess-pawns', name: 'Pawn Wars', emoji: '🏁', what: 'Pawns only: first to the other end', tone: '#4E6E8E', section: 'chess', ladder: PAWN_STEPS,
    load: () => import('./chess-pawns') },
  { path: 'chess-check', name: 'Check!', emoji: '👑', what: 'Is the king attacked? Get him out', tone: '#A0524B', section: 'chess', ladder: CHECK_STEPS,
    load: () => import('./chess-check') },
  { path: 'chess-mate', name: 'Mate in One', emoji: '🏆', what: 'Win the game in one move', tone: '#B8862E', section: 'chess', ladder: MATE_STEPS,
    load: () => import('./chess-mate') },
];

export const gameByPath = (path: string | undefined): Game | undefined => GAMES.find((g) => g.path === path);

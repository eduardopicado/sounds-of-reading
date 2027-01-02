# CLAUDE.md

Phonics, writing, maths and jiu-jitsu games web app for a 6-year-old, played
on an iPad from the home screen and shared with his school friends. The original brief is `docs/HANDOVER.md`;
the prototypes it came from are in `docs/original-games/`.

## Rules

- No accounts, analytics, ads, or third-party network requests. Fonts are
  self-hosted. Nothing leaves the device. The built page carries a
  Content-Security-Policy (`vite.config.ts`) that makes the browser refuse
  any other origin; a new kind of resource has to be allowed there.
- Static site, offline-capable PWA. State in `localStorage` only, through
  `src/lib/storage.ts`, which guards every call and returns the fallback for
  a saved value of the wrong kind, and keeps each profile's values apart
  (`src/lib/profiles.ts`).
- One shared content file: `src/content/words.ts`. Never duplicate word lists
  per game.
- Grapheme highlights use the explicit positions in the content file, never
  `indexOf`. A spelling that appears twice must be bracketed — `ba[th]` — and
  an unbracketed ambiguous word fails the content test rather than guessing.
- Sound colour is an underline and a wash behind dark text, never the text
  colour itself. WCAG AA, checked by the content test.
- Keep single-storey a/g letterforms (Andika) for anything the child reads.
- Speech: `en-AU` voice, falling back to `en-GB`; every speech call wrapped in
  try/catch; unlocked on the first tap for iOS.
- Test at iPad Safari sizes (820×1180 both ways) and 375px wide. Zero console
  errors.
- Run the content test before committing any content change.
- A game schedules its timers through `lifetime()` (`src/lib/life.ts`) and
  ends it on unmount, so nothing it planned — a word, a fanfare, a
  microphone — happens after he has left the game. Leaving also cancels
  speech (whose `onEnd` then never runs, and whose `done` settles as
  stopped) and stops sound effects still playing; the router does both.
  Anything that carries on after speech goes through the game's lifetime,
  so it never carries on once he has left.
- A round never shows the same word twice (`uniqueWords`), and a word offered
  between several sounds must fit only one of them (`fitsAnother`).

## Commands

```
npm run dev              # local dev server
npm run build            # typecheck, then build to dist/
npm run validate:content # the content test on its own
npm run test:unit        # unit tests for the shared code (speech, audio, sfx, lifetime, coach, settings)
npm test                 # content and unit tests, then the Playwright suite
```

CI runs all of these on every pull request and push, the browser tests as
one job per device, side by side. GitHub Pages deploys
only after CI has passed on a push to `main` (`.github/workflows/deploy.yml`).

The recordings are made by hand, never in CI, with the ElevenLabs key in the
environment (`public/audio/README.md`):

```
npm run make:audio       # the words
npm run make:sfx         # the sound effects
npm run make:sounds      # the sounds on their own ("sss", "sh"), one per phoneme
```

## Layout

```
src/content/words.ts   the content file — sounds, words, families, phrases, and
                       PHONEMES: the sound each spelling makes, one recording each
src/content/index.ts   loads it into typed data with explicit positions
src/content/spans.ts   works out which letters carry a sound; refuses to guess
src/content/graphemes.ts  cuts a one-syllable word into its sounds (Pass and Shoot)
src/content/near-words.ts the nearest real words, for wrong answers that need reading
src/content/handwriting.ts how each letter is written: strokes, families, heights
src/content/sort-sets.ts the sound sets Sound Sort offers
src/content/spelling.ts the tiles for spelling a word, wrong ones included (Build the Word)
src/content/contrasts.ts two spellings of one sound and the rule between them
                       (Same Sound, Two Ways)
src/content/big-words.ts two-syllable words from words.ts, each level worked out
                       from the spellings in its parts
src/content/sight.ts   sight words for the games with the Phonics / Sight words
                       switch: the sets for his level, lookalikes, a board with
                       no sound-alike twins, letter tiles that cannot spell one
src/content/stories.ts Read and Point: the stories (STORIES in words.ts, every
                       word readable at the story's level) cut into words to
                       tap, and the sight word to hunt for in each; and in
                       scoops, the phrases a / marks in STORIES, never ending
                       on "a" or "the", and a sentence scooped wrong beside it
src/content/beat-time.ts Beat Your Time: the same stories read three times, each
                       read's time against the last, and the race of the three
src/content/coach-says.ts Coach Says: the things, places and instructions from
                       words.ts, made into questions with exactly one answer
src/content/flash-phrases.ts Flash Phrases: the steps, the phrases for his levels
                       (FLASH_PHRASES in words.ts), lookalikes one letter off, and
                       how long a phrase shows
src/content/punctuation.ts Punctuation Ref: the sentences (PUNCTUATION_SENTENCES
                       and the lists, short words and owners in words.ts, written
                       right) with one mistake taken out, and the rule for each
src/content/sentences.ts Build a Sentence: PUNCTUATION_SENTENCES heard then built a
                       word at a time, joining words (JOIN_SENTENCES in
                       words.ts, never offering one that would also fit),
                       two sentences made one (TWO_SENTENCES), and does it make
                       sense: a word left out (SENSE_MISSING) or two swapped
                       (SENSE_SWAPS)
src/content/wow-words.ts Wow Words: a plain word (said, went, big) swapped for one
                       that says more, chosen from words that do not fit what
                       is happening (WOW_SAID, WOW_WENT, WOW_DESCRIBE in
                       words.ts), then the plain word spotted in a sentence
src/content/verbs.ts   Match Report: the doing words that break the -ed rule
                       (PAST_TENSES in words.ts, run ran @2, in families that
                       change the same way), the mistake a child makes (runned,
                       goed; never one that is a word, PAST_TENSE_REAL_TRAPS),
                       and the report's sentences (MATCH_REPORT_SENTENCES), each
                       read at the level of its hardest word
src/content/rhyme.ts   Rhyme Time: the word families' words in his reading lists
                       as rhyming sets (RHYMES_ALIKE joins the families that
                       rhyme spelt differently, tail and whale), chants with
                       the rhyme to finish (RHYME_CHANTS), rhymes spelt
                       differently (RHYME_TWINS); the content test checks them
                       with an Australian accent (saw rhymes with more)
src/content/english.ts Word Positions (naming, doing, describing words tagged in
                       WORD_KIND_SENTENCES), Opposites and Same (OPPOSITES,
                       SAME_MEANING, COMPOUND_WORDS; never a wrong choice that is
                       also right) and Story Order (PICTURE_ORDERS, STORY_ORDERS,
                       STORY_QUESTIONS on the Read and Point stories), from words.ts
src/content/word-parts.ts Word Parts: the spelling rules that put an ending on
                       (hop → hopping, smile → smiling, cry → cried), what -ed
                       says, and the fronts and endings that change a meaning
src/content/foosball.ts Foosball Words: words cut into sounds (graphemes.ts), one
                       rod each, with the swaps that make other real words
src/content/word-search.ts Word Search: the themed lists from words.ts, the grid
                       steps, and the grids, checked so no blocked word is
                       spelt by chance and every hidden word appears once
src/content/maths.ts   the maths games' questions and levels (NSW K–Year 2; the
                       Year 2 steps sit at the top of each game's ladder; Times
                       Table Sprint goes on to 12 × 12, Years 3–4), and
                       timeWords(), the one way the app says a time
src/content/times-blocks.ts Times Table Blocks: the table to 12 × 12 with each sum
                       as a block from the corner (5 rows of 6), a colour for each
                       number, the lines he can count along, and the questions
                       (find, build, hidden, its twin, square numbers, build a number)
src/content/patterns.ts Kit Patterns: repeating patterns of shirts (each its own
                       colour and look, for a child who can't tell red from
                       green), the part that repeats, the same pattern in balls
                       or claps, and number patterns that grow or shrink
src/content/calendar.ts Fixture Calendar: the days, months and seasons, real
                       calendars (Monday first), and the questions about them
src/content/measure.ts Measure the Pitch: comparing lengths, boots end to end (and
                       the gaps or overlaps that make it wrong), a ruler, metres
                       or centimetres, squares covering a shape, cups in a bottle
src/content/chance.ts  Pick a Bib: bibs in a see-through bag, certain, possible,
                       impossible, likely and unlikely, a spinner, ten picks
src/content/chess.ts   chess: how each piece moves, the fewest moves to a square,
                       and the first chess games' questions
src/content/world.ts   World Map: the continents and oceans, a fact for each,
                       and the direction and "between" questions; seven
                       continents in English, eight in Portuguese (Central
                       America its own, as Brazilian schools count them);
                       world-shapes.ts is the map itself (made by
                       tools/make-world.ts from Natural Earth, never edited),
                       projection.ts puts a longitude and latitude on it, and
                       seas.ts says which ocean a point of water is in
src/content/globe.ts   the globe's sums: the map's shapes taken back to longitude
                       and latitude, the ball turned, and what is under a tap
src/content/map-view.ts zooming the map and the globe: what shows, never off the
                       edge, and how close to go to show him a country
src/content/flags.ts   Flags: the countries, their flags, what is on each one,
                       the look-alikes, and the questions
src/content/capitals.ts Capital Cities: Australia's states and their capitals,
                       and the world's; australia-shapes.ts is the map of the
                       states (tools/make-australia.ts), australia-projection.ts
                       puts a city on it
src/content/angles.ts  Futebol de Botão: hitting the ball at an angle, the steps (a
                       right angle, degrees, a dial, no dial), which angles each
                       asks for (only ones its arrow can stop at), and what is
                       said about a shot, always against the right angle
src/content/bjj.ts     jiu-jitsu: the moves, their IBJJF points, and what the BJJ
                       games ask and say (Weigh-In's things and weight classes
                       too), every word in English and Portuguese
src/content/space.ts   Solar System: the eight planets (size, moons, a fact each),
                       the Mystery Planet questions, which planets each says yes
                       to and when to offer it, and day and night, both languages
src/content/science.ts the science games (Push or Pull, Life Cycles, Made for the
                       Job, Dress for the Weather): their questions, each with one
                       right answer and the reason; games/science-kit.ts is the
                       frame they share
src/content/history.ts Then and Now: everyday jobs (lighting the house, talking to
                       someone far away) and their things oldest first, life when
                       his grandparents were six, football long ago, and what
                       difference a new thing made (the fridge, the plane), both
                       languages
src/content/safety.ts  Who Can Help?: who to ask, is it an emergency, calling 000
                       (police, fire or ambulance), and staying safe (smoke, roads,
                       the beach), each answer what Australian services teach
                       children, written down at the top of the file
src/content/celebrations.ts Special Days: celebrations and days of remembering here and
                       around the world (Festa Junina too), what people do, the
                       month, and their order through the year (never a day
                       whose date moves, nor two that share a month)
src/content/music.ts   Copy the Chant: the chants (ta, ti-ti, and a rest), loud and
                       soft, fast and slow, high and low, a tune up or down, and
                       the judging of his taps against the drum or a chant, which
                       forgives a little (a touch screen is late) but never
                       passes steady claps for a rhythm
src/content/bells.ts   Echo Bells: a xylophone of do re mi so la (each bar its own
                       colour, length and name), tunes to play back, so and mi
                       first, same or different, and tune shapes that differ
src/content/paint.ts   Mix the Kit: the paints (red, yellow, blue, white, black),
                       what two or three make, lighter and darker, the primary
                       colours no paints mix to make, and the kits to paint
src/content/mirror.ts  Mirror Kit: pictures on a grid that match themselves in a
                       mirror line (blue and yellow only, never red against
                       green), half given to paint, which one matches, the
                       square that does not, and the mirror lying down
src/content/food.ts    Fuel for the Match: the foods, each in one of the five food
                       groups of the Australian Guide to Healthy Eating or a
                       sometimes food (only foods whose group is plain: no beans,
                       tomatoes or nuts), match day, and the lunchbox check
src/content/feelings.ts Good Sport: faces and feelings, football moments, being a
                       good teammate, fair play, big feelings and winning or
                       losing (a feeling only ever offered beside ones of the
                       other kind, so two can never both be true)
src/content/bins.ts    Bin Sort: the yellow, green and red bins and a drop-off,
                       the things that go in each (only those every council
                       agrees on: no food scraps, no soft plastics), what each
                       bin's things become, using things again, and bin night
src/content/coding.ts  Code the Striker: the pitch, the arrow cards, running a
                       program square by square and saying what went wrong, and
                       puzzles made at random and checked to be solvable
src/content/pixels.ts  Pixel Code: 5 × 5 pictures (a heart, a trophy, a goal) whose
                       rows are codes ("1 white, 3 green, 1 white"), codes near
                       a row's own that make another row, and the bug to find
src/content/orbits.ts  Planet Orbits: how far out each planet is and how long its
                       year, the Earth's day and year, the Moon's month and where
                       it is for each shape, both languages
src/content/football-rules.ts Football Ref: the Laws of the Game cut down to what a
                       child sees (throw-in, corner, goal kick, free kick or
                       penalty, cards, the referee's signals, offside and the
                       cases that look like it), each picture's players
                       placed so the Laws give one answer
src/content/formations.ts Formation Coach: the four positions, their jobs and where
                       they play, and formations (always 10 outfield players,
                       the goalkeeper making 11) to sum and to set up
src/content/commentary.ts what the football commentator shouts, both languages
src/content/pt.ts      Portuguese names in sentences: each name's article, joined
                       to "de" ("da Austrália", "de Portugal", "dos Estados
                       Unidos"); the geography games speak Portuguese through it
src/lib/               speech.ts (voices, and saying things: every line, and
                       every run of lines, settles once as said, stopped or
                       timeout; wait on its `done`, never a timer of your
                       own; on an iPad, whose own voice turns every other
                       sound down, a recording waits for it to come back up),
                       sfx.ts (sound
                       effects, made from tones or recorded, and the music
                       game's claps, drum and whistle on the audio clock), audio.ts and
                       clip-id.ts (recorded words, a line whole or a sentence
                       at a time, each shared one recorded once; and which voice says
                       them: public/audio/README.md; a list that could not
                       be fetched is asked for again), word-cache.ts (the
                       words are not installed with the app but saved as each
                       is first heard; offline, one never heard is said by
                       the device voice), save-words.ts (Grown-ups' Words for
                       a trip: every one saved at once before going offline,
                       the card drawn from one TripState),
                       storage.ts,
                       settings.ts, coach.ts (the record of how each sound is
                       going, and the week moved up a level: new, kept, or
                       put back and not tried again for a week), practice.ts (the same for each step of the
                       maths frame's games: the last answers, right first
                       time or not), warm-up.ts (the warm-up on home: the
                       steps he has missed lately and Real or Silly?, short
                       rounds in the games themselves, Next from one to the
                       next, planned once a day), stickers.ts (one for every
                       round finished), medals.ts (bronze, silver and gold for
                       a round with every one right first time: by the step
                       it started on, a third of the ladder each, or by the
                       reading level of its words; kept for good, one of
                       each per game), crests.ts (team crests a grown-up adds,
                       kept on the device), colour.ts, highlight.ts (a word with
                       its sound marked), router.ts, life.ts (a game's timers),
                       strokes.ts (judging a traced stroke), drag.ts (one finger
                       at a time on something dragged: a second finger is
                       ignored), pinch.ts (one finger or two on a map: tap,
                       drag, pinch), fly.ts (a view moving smoothly to
                       another, in legs), answers.ts (the older word games' turn: asking,
                       then the answer shown until what is said has finished
                       and what is written has been read), recorder.ts (the
                       microphone, for Be the Commentator), dom.ts, random.ts,
                       update.ts (the "new version, tap to update" button,
                       given back if a tap has not reloaded in 10 seconds),
                       backup.ts (his progress saved to a file from Grown-ups
                       and put back, all or nothing; storage.ts reads and
                       replaces the lot), profiles.ts (who is playing:
                       profiles all of one kind, each with its own saved
                       values and its name in its own settings; the first
                       keeps his under sor:, every other is under sor~<id>:,
                       chosen in storage.ts; switched only in Grown-ups, the
                       home screen saying whose it is when there are several),
                       favourites.ts (My games: a home tile held for a moment
                       is starred into a row at the top, and held again comes
                       out; per profile), press.ts (a press held for a
                       moment, Grown-ups' and the tiles' alike: a slide is a
                       scroll, the click after a hold is swallowed, and Enter
                       or Space held works as a finger)
src/ui/components.ts   header, setup panel, chips, win overlay
src/ui/writing.ts      letters on writing lines, for the screen and the printed sheet
src/games/catalog.ts   every game, once: its address, tile, section, ladder and
                       where its code is. A new game is one entry here; the
                       routes, the home tiles, the progress card and the
                       tests are made from it. Each game's code is fetched
                       when it is first opened
src/games/             one file per game, plus home.ts (tiles by section, each
                       folded to its first row with Show all, what he opens
                       kept per profile; the warm-up and the coach's picks)
                       and grown-ups.ts (the settings, opened
                       by holding a button on home for three seconds)
                       maths-kit.ts: the frame every maths game sits in (round,
                       levels, results, the Start screen); a maths game only
                       asks one question. hearAnswers puts a 🔊 beside each
                       answer that is words (the science and health games;
                       never a reading game), and tools/answer-lines.ts lists
                       what it says for the recordings. `lobby` is something of the
                       game's own to play with on the Start screen (Times Table
                       Blocks' whole table). A new maths game that needs a team
                       picture uses a country with its flag; club kits are
                       fine where it is a shirt
                       chess-kit.ts draws the board and the pieces the chess
                       games share (src/content/chess.ts has the rules);
                       bjj-art.ts draws the moves and the referee's signals;
                       football-art.ts the pitch and the football referee;
                       space-art.ts the planets, the Sun, and day and night;
                       lang-kit.ts is the 🇦🇺/🇧🇷 language switch and speech
                       the BJJ and geography games share; bjj-kit.ts adds
                       the belt
                       world-kit.ts is the world map the geography games
                       share, with its taps (a little off a coast counts),
                       its zoom (two fingers, or − and +), `show`, which goes
                       in to a country to show him where it is, and the 🌍
                       button that makes it a globe (globe.ts: the ball,
                       painted from the flat map's own colours)
                       teams.ts: the football teams, their flags and kits,
                       and the side he plays and the opponent, the same in
                       every football game (rivalFor; never his own made-up
                       sides at random);
                       narration.ts: the commentator ("Goooool do Brasil!")
                       voices.ts: #/voices, the voice diagnostics, linked
                       from nowhere
tools/                 content maintenance scripts (not shipped); make-audio.ts and
                       make-sfx.ts make the recordings in public/audio/;
                       make-world.ts and make-australia.ts the maps, sharing
                       shapes.ts
tests/content.spec.ts  the content test
tests/unit/            unit tests for the shared code, in Node with small fakes
tests/e2e/             Playwright (review.spec.ts: regressions from the 2026-09 review)
```

## Adding words

Edit `src/content/words.ts`, then `npm run validate:content`. The test checks
every real word against an English dictionary, every silly word against it the
other way round, every Word Builder build both ways, the blocklist, the
grapheme positions, and the colour contrast. It also checks every pair of real
words that sound the same with an Australian accent is listed in
`SOUNDS_ALIKE` (Penalty Shootout says a word and must never offer its twin).
If it fails it names the word.

`tools/regen-silly.ts` rebuilds the silly word lists from scratch when a sound
is added; it only ever proposes non-words that are pronounceable and contain
the target grapheme.

/*  words.ts — THE content file.
 *
 *  Every game reads this and only this. Adding a word, a sound or a whole level
 *  means editing this file, never a game.
 *
 *  ── How to write a word ────────────────────────────────────────────────────
 *  Words live in a `words:` string, one word per `|`, with an optional emoji:
 *
 *      words: 'ship 🚢 | fish 🐟 | shed 🏚 | brush 🪥'
 *
 *  The app has to know exactly which letters to underline. Normally it works
 *  that out on its own, because the sound's spelling appears once. When it
 *  appears twice, put the letters you mean in brackets:
 *
 *      'ba[th] 🛁'          underline the th in bath
 *      'thir[th]een'        the second th, not the first
 *      'c[a]k[e] 🎂'        a split digraph: two pieces, both underlined
 *
 *  If the spelling appears more than once and you have NOT bracketed it, the
 *  content test fails and tells you which word. It never guesses. (The old
 *  prototypes guessed with indexOf and underlined "in *the* bath".)
 *
 *  ── Levels ────────────────────────────────────────────────────────────────
 *  `level` is the level a child must have reached to decode the word — the
 *  latest grapheme it contains, not just the one it practises. "phone" targets
 *  ph (level 4) but its o_e is level 7, so phone is level 7.
 *
 *  ── Colour ────────────────────────────────────────────────────────────────
 *  A sound owns a `hue`, and the app derives two tones from it: a deep one for
 *  the underline and a light one for chip fills. Both are contrast-checked by
 *  the content test. Never set colour as text colour — dark ink always.
 */

export type Level = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

export interface SoundSpec {
  /** stable id, used in saved settings — renaming one resets a parent's picks */
  id: string;
  /** what the chip shows the child */
  label: string;
  /** the example word the school sheet uses */
  asIn: string;
  /** the letters that write this sound. First one is the canonical spelling. */
  spellings: string[];
  level: Level;
  /** true if a game may use this as a target to sort, call or collect */
  practice: boolean;
  /** only needed when `practice` is true — non-practice graphemes are never drawn */
  hue?: number;
  /** sounds that share a group are two spellings of one sound (ai/ay, ee/ea) */
  group?: string;
  /** the sound itself, a key of PHONEMES: what a teacher says for it, and the
      one recording of it that every spelling of it shares. Needed when
      `practice` is true; the doubled letters (ss, ll) carry one too, so a
      word with them can be sounded out */
  phoneme?: string;
  words?: string;
  /** pronounceable non-words that DO contain the target spelling */
  silly?: string;
}

/** The school's eight levels, then two more of other spellings for after
    them. Each one includes everything before it. */
export const LEVELS: { n: Level; name: string; blurb: string }[] = [
  { n: 1, name: 'Level 1', blurb: 's a t p i n' },
  { n: 2, name: 'Level 2', blurb: 'm d g o c k ck e u r' },
  { n: 3, name: 'Level 3', blurb: 'b h f l j v w x y z' },
  { n: 4, name: 'Level 4', blurb: 'sh ch th qu ng wh' },
  { n: 5, name: 'Level 5', blurb: 'ai ay ea ee ie igh oa ow' },
  { n: 6, name: 'Level 6', blurb: 'oi oy oo ou ow er ir ur ar or' },
  { n: 7, name: 'Level 7', blurb: 'a_e e_e i_e o_e u_e' },
  { n: 8, name: 'Level 8', blurb: 'aw air are ear eer ore dge tch' },
  { n: 9, name: 'Level 9', blurb: 'ey ue ie ea oe au eigh' },
  { n: 10, name: 'Level 10', blurb: 'kn wr mb ch y a o' },
];

/** the highest level there is */
export const TOP_LEVEL: Level = 10;

/*  ── The sounds ────────────────────────────────────────────────────────────
 *  Ordered by the level that introduces them. `practice: false` means the
 *  grapheme still counts towards working out a word's level, but no game
 *  offers it as a target — nobody wants to sort words by "tt".
 *
 *  A word may carry its own level with `@n` when it needs a later grapheme
 *  than the sound it practises: 'mother 👩 @6' is a th word, but its er is
 *  level 6, so a level 4 child never sees it.
 */
export const SOUNDS: SoundSpec[] = [
  /* ── Level 1 ───────────────────────────────────────────────────────────── */
  { id: 's', label: 's', asIn: 'sat', spellings: ['s'], level: 1, practice: true, phoneme: 's', hue: 14,
    words: 'sat | sit 🪑 | sip 🥤 | sap | snap 🫰 | snip ✂️ | spit 💦 | spat | pits | pins 📌 | tins 🥫 | taps 🚰',
    silly: 'sint | sinn | [s]as | [s]ast | sann' },
  { id: 'a', label: 'a', asIn: 'ant', spellings: ['a'], level: 1, practice: true, phoneme: 'a', hue: 151,
    words: 'at | an | sat | pat | tap 🚰 | nap 😴 | pan 🍳 | tan | sap | snap 🫰 | spat | ants 🐜',
    silly: 'sas | sast | sann | tast | tant | tann | pann | nast | nant | nann' },
  { id: 't', label: 't', asIn: 'tap', spellings: ['t'], level: 1, practice: true, phoneme: 't', hue: 288,
    words: 'at | it | tap 🚰 | tip 💡 | tin 🥫 | tan | sat | pat | pit 🕳 | spit 💦 | spat | taps 🚰',
    silly: '[t]ant | [t]ast | tann | tinn | [t]ist' },
  { id: 'p', label: 'p', asIn: 'pin', spellings: ['p'], level: 1, practice: true, phoneme: 'p', hue: 65,
    words: 'pat | pin 📌 | pit 🕳 | pan 🍳 | tap 🚰 | tip 💡 | nap 😴 | sip 🥤 | sap | spit 💦 | snap 🫰 | pants 👖 | pass @2',
    silly: 'pinn | pist | pann' },
  { id: 'i', label: 'i', asIn: 'pin', spellings: ['i'], level: 1, practice: true, phoneme: 'i', hue: 202,
    words: 'it | in | sit 🪑 | sip 🥤 | pin 📌 | pit 🕳 | tip 💡 | tin 🥫 | spit 💦 | snip ✂️ | spin 🌀 | pins 📌',
    silly: 'sint | sinn | tist | tinn | pist | pinn | nin | nist | nint | ninn' },
  { id: 'n', label: 'n', asIn: 'nap', spellings: ['n'], level: 1, practice: true, phoneme: 'n', hue: 339,
    words: 'an | in | nap 😴 | nip | pan 🍳 | pin 📌 | tan | tin 🥫 | snap 🫰 | snip ✂️ | spin 🌀 | ants 🐜',
    silly: '[n]in | [n]inn | [n]int | nist | nast | [n]ant | [n]ann' },
  { id: 'nn', label: 'nn', asIn: 'inn', spellings: ['nn'], level: 1, practice: false, phoneme: 'n' },

  /* ── Level 2 ───────────────────────────────────────────────────────────── */
  { id: 'm', label: 'm', asIn: 'map', spellings: ['m'], level: 2, practice: true, phoneme: 'm', hue: 76,
    words: 'mat 🧘 | map 🗺 | man 👨 | mud | mug ☕ | mop 🧹 | met | mess | moss | mist 🌫 | camp ⛺ | drum 🥁',
    silly: 'menk | menn | mesk | mok | muk | mip | mit | mik | mep | mup' },
  { id: 'd', label: 'd', asIn: 'dog', spellings: ['d'], level: 2, practice: true, phoneme: 'd', hue: 213,
    words: 'dog 🐕 | dot ⚫ | dig ⛏ | den 🏕 | duck 🦆 | dust | drum 🥁 | red 🟥 | mud | sad 😢 | desk 🪑 | pond | [d]id',
    silly: 'dut | det | donk | donn | duss | dosk | dont | [d]ed | dat | dek' },
  { id: 'g', label: 'g (girl)', asIn: 'got', spellings: ['g'], level: 2, practice: true, phoneme: 'g', hue: 350,
    words: 'got | gum | gap | gas ⛽ | grin 😁 | grass 🌿 | dog 🐕 | pig 🐷 | big | mug ☕ | rug 🧶 | e[g]g 🥚',
    silly: 'gomp | gont | gind | gock | gisk | gint | giss | gick | gend | gesk' },
  { id: 'o', label: 'o', asIn: 'dog', spellings: ['o'], level: 2, practice: true, phoneme: 'o', hue: 127,
    words: 'on | got | dog 🐕 | dot ⚫ | mop 🧹 | top 🔝 | pot 🍲 | rock 🪨 | sock 🧦 | pond | cot 🛏 | moss | not | stop 🛑',
    silly: 'sok | sost | sond | sonk | somp | sosk | sont | sonn | tok | tos' },
  { id: 'c', label: 'c (cat)', asIn: 'cat', spellings: ['c'], level: 2, practice: true, phoneme: 'k', hue: 264,
    words: 'cat 🐈 | cup ☕ | can 🥫 | cap 🧢 | cot 🛏 | cod 🐟 | cut ✂️ | cost | camp ⛺ | cross | crust | cast',
    silly: 'cank | cass | cand | cont | cosk | [c]ick | cint | ciss | cund | cimp' },
  { id: 'k', label: 'k', asIn: 'kit', spellings: ['k'], level: 2, practice: true, phoneme: 'k', hue: 41,
    words: 'kid 🧒 | kit 🧰 | kept | skip | skin | ask | task | risk | dusk 🌆 | desk 🪑 | tusk 🦣 | skid',
    silly: '[k]uk | guk | [k]ok | gik | sak | gek | sek | sok | tok | tek' },
  { id: 'ck', label: 'ck', asIn: 'duck', spellings: ['ck'], level: 2, practice: true, phoneme: 'k', hue: 178,
    words: 'duck 🦆 | rock 🪨 | sock 🧦 | sick 🤒 | pick | pack 🎒 | neck | tick ⏰ | stick | truck 🚚 | sack | kick ⚽',
    silly: 'nuck | ceck | gick | gock | kock | gack | nack | cuck | kuck | teck' },
  { id: 'e', label: 'e', asIn: 'egg', spellings: ['e'], level: 2, practice: true, phoneme: 'e', hue: 315,
    words: 'egg 🥚 | end | red 🟥 | den 🏕 | ten 🔟 | net 🥅 | pet 🐶 | get | met | desk 🪑 | nest 🪺 | rest 😴 | tent ⛺',
    silly: 'sek | sem | sep | ses | sest | senk | semp | sesk | seck | senn' },
  { id: 'u', label: 'u', asIn: 'cup', spellings: ['u'], level: 2, practice: true, phoneme: 'u', hue: 90,
    words: 'up ⬆️ | us | cup ☕ | cut ✂️ | mud | mug ☕ | sun ☀️ | run 🏃 | rug 🧶 | duck 🦆 | dust | gum',
    silly: 'sut | sust | sund | susk | sunt | tud | tuk | tus | tust | tunk' },
  { id: 'r', label: 'r', asIn: 'run', spellings: ['r'], level: 2, practice: true, phoneme: 'r', hue: 227,
    words: 'red 🟥 | run 🏃 | rug 🧶 | rock 🪨 | rat 🐀 | rip | rest 😴 | grin 😁 | grass 🌿 | drum 🥁 | crust | trip ✈️',
    silly: 'rup | rak | rik | rus | ris | ros | ruk | rop | ron | rann' },
  { id: 'ss', label: 'ss', asIn: 'mess', spellings: ['ss'], level: 2, practice: false, phoneme: 's' },

  /* ── Level 3 ───────────────────────────────────────────────────────────── */
  { id: 'b', label: 'b', asIn: 'bat', spellings: ['b'], level: 3, practice: true, phoneme: 'b', hue: 3,
    words: 'bat 🦇 | bed 🛏 | bus 🚌 | big | bag 🎒 | bin 🗑 | box 📦 | bell 🔔 | black | brick 🧱 | crab 🦀 | web 🕸 | back | best | but',
    silly: 'bann | balt | bamp | bazz | bult | buft | benk | besk | benn | beft' },
  { id: 'h', label: 'h', asIn: 'hat', spellings: ['h'], level: 3, practice: true, phoneme: 'h', hue: 140,
    words: 'hat 🎩 | hen 🐔 | hop | hug 🤗 | hill ⛰ | hand ✋ | help | hot 🔥 | ham 🍖 | hid | hut 🛖 | hiss 🐍 | hit | him',
    silly: 'hezz | helt | hesk | heff | hinn | hink | hisk | himp | hift | hoff' },
  { id: 'f', label: 'f', asIn: 'fan', spellings: ['f'], level: 3, practice: true, phoneme: 'f', hue: 277,
    words: 'fan 🪭 | fox 🦊 | fun | fit | fell | flag 🚩 | frog 🐸 | fast | fist ✊ | [f]luff | gift 🎁 | left | fans',
    silly: 'filt | fos | fimp | fint | fep | fup | fus | fut | fip | fis' },
  { id: 'l', label: 'l', asIn: 'leg', spellings: ['l'], level: 3, practice: true, phoneme: 'l', hue: 54,
    words: 'leg 🦵 | log 🪵 | lip 👄 | lid | lamp 💡 | land | lost | milk 🥛 | help | black | glass 🥛 | flat',
    silly: 'loff | [l]olt | leb | lef | lif | lozz | lomp | lond | [l]el | [l]al' },
  { id: 'j', label: 'j', asIn: 'jam', spellings: ['j'], level: 3, practice: true, phoneme: 'j', hue: 191,
    words: 'jam 🍓 | jet ✈️ | job | jug 🫙 | jump | just | jog 🏃 | jazz 🎷 | jab | jot | jugs 🫙 | jets ✈️',
    silly: 'jef | jif | jeg | jek | jas | jos | jel | jal | jop | jil' },
  { id: 'v', label: 'v', asIn: 'van', spellings: ['v'], level: 3, practice: true, phoneme: 'v', hue: 328,
    words: 'van 🚐 | vet 🩺 | vest 🦺 | vat | visit | vel[v]et | oven 🔥 | seven 7️⃣ | eleven | given | event | invent',
    silly: 'vos | vop | vep | vup | ves | vus | vit | vut | vezz | vip' },
  { id: 'w', label: 'w', asIn: 'web', spellings: ['w'], level: 3, practice: true, phoneme: 'w', hue: 104,
    words: 'web 🕸 | wet 💧 | win 🏆 | wig | wind 🌬 | will | wall | west | wag | wax | swim 🏊 | twig',
    silly: 'wint | wizz | wift | wef | weg | wiff | wek | wel | wil | wim' },
  { id: 'x', label: 'x', asIn: 'box', spellings: ['x'], level: 3, practice: true, phoneme: 'ks', hue: 241,
    words: 'box 📦 | fox 🦊 | six 6️⃣ | fix 🔧 | mix 🥣 | ox 🐂 | wax | tax | exit 🚪 | next | flex 💪 | sixty',
    silly: 'lix | cex | cux | cix | cax | yix | yax | pux | pex | yux' },
  { id: 'y', label: 'y', asIn: 'yes', spellings: ['y'], level: 3, practice: true, phoneme: 'y', hue: 17,
    words: 'yes ✅ | yet | yak 🐃 | yell | yum 😋 | yap | yelp | yank | yes | yum 😋',
    silly: 'yop | yos | yis | yot | yef | yeg | yed | yit | yeb | yik' },
  { id: 'z', label: 'z', asIn: 'zip', spellings: ['z'], level: 3, practice: true, phoneme: 'z', hue: 154,
    words: 'zip 🤐 | zap ⚡ | zig | zest | bu[z]z 🐝 | fi[z]z 🫧 | ja[z]z 🎷 | fu[z]z | [z]igzag | zips 🤐 | zaps ⚡ | zoo 🦁 @6',
    silly: 'zeff | zeck | zelt | zeft | zemp | [z]ezz | zess | zent | zinn | zesk' },
  { id: 'll', label: 'll', asIn: 'bell', spellings: ['ll'], level: 3, practice: false, phoneme: 'l' },
  { id: 'ff', label: 'ff', asIn: 'off', spellings: ['ff'], level: 3, practice: false, phoneme: 'f' },
  { id: 'zz', label: 'zz', asIn: 'buzz', spellings: ['zz'], level: 3, practice: false, phoneme: 'z' },
  { id: 've', label: 've', asIn: 'have', spellings: ['ve'], level: 3, practice: false, phoneme: 'v' },

  /* ── Level 4 — the school sound sheet ──────────────────────────────────── */
  { id: 'sh', label: 'sh', asIn: 'ship', spellings: ['sh'], level: 4, practice: true, phoneme: 'sh', hue: 285,
    words: 'ship 🚢 | fish 🐟 | shell 🐚 | shed 🏚 | brush 🪥 | shop 🏪 | wish ⭐ | crash 💥 | shelf | shut | splash 💦 | dish 🍽 | shin | rush | shrimp 🦐 | shot | sheep 🐑 @5 | shark 🦈 @6 | shirt 👕 @6',
    silly: 'shink | shisk | shilt | shek | shel | shem | shomp | shosk | shoft | shach' },
  { id: 'ch', label: 'ch', asIn: 'chip', spellings: ['ch'], level: 4, practice: true, phoneme: 'ch', hue: 24,
    words: 'chip 🍟 | chin 😀 | chick 🐤 | chop 🪓 | chest 🧰 | chat 💬 | chess ♟ | chill 🥶 | chimp 🐒 | much | such | rich 💰 | lunch 🍱 | bench 🪑 | branch 🌿 | munch | cheese 🧀 @5 | chain ⛓ @5 | [ch]urch ⛪ @6 | chair 🪑 @8',
    silly: 'chist | chift | chosk | choft | chosh | chast | chalp | chalt | chush | chusk' },
  { id: 'th-voiced', label: 'th (them)', asIn: 'them', spellings: ['th'], level: 4, practice: true, phoneme: 'dh', hue: 218, group: 'th',
    words: 'them 👥 | this 👉 | that 👈 | then ⏭ | than | with 🤝 | thus | mother 👩 @6 | father 👨 @6 | brother 👦 @6 | other @6 | weather ⛅ @6 | gather @6 | rather @6 | bother @6 | together @6 | feather 🪶 @6 | these @7 | those @7',
    silly: 'thach | thant | thand | thosh | tholp | thosk | thisk | thish | thift | thed' },
  { id: 'th-unvoiced', label: 'th (thin)', asIn: 'thin', spellings: ['th'], level: 4, practice: true, phoneme: 'th', hue: 200, group: 'th',
    words: 'thin 📏 | thick 📚 | think 💭 | thing | thud | thump | cloth 🧵 | moth 🦋 | path 🛤 | bath 🛁 | fifth | sixth | tenth | thumb 👍 | three 3️⃣ @5 | teeth 🦷 @5 | tooth 🦷 @6 | north @6 | thirteen @6',
    silly: 'klath | dreth | speth | voth | [th]reth | gluth | gruth | vath | twoth | skuth' },
  { id: 'qu', label: 'qu', asIn: 'queen', spellings: ['qu'], level: 4, practice: true, phoneme: 'kw', hue: 330,
    words: 'quit | quiz ❓ | quilt 🛏 | quick ⚡ | quack 🦆 | quest | quip | quill | squid 🦑 | squish | squint | squash | queen 👑 @5 | quiet 🤫 @5 | square ⬛ @8',
    silly: 'quind | quink | quilp | quulp | quult | quump | quend | quelp | quenk | quab' },
  { id: 'ng', label: 'ng', asIn: 'ring', spellings: ['ng'], level: 4, practice: true, phoneme: 'ng', hue: 160,
    words: 'ring 💍 | king 🤴 | song 🎵 | wing 🪽 | swing 🛝 | string 🧵 | strong 💪 | sing 🎤 | long 📏 | bring 🎁 | thing | bang 💥 | hang | rang | lung 🫁 | stung | morning 🌅 @6',
    silly: 'drang | frong | scring | drong | glung | fring | scrung | grong | twung | trang' },
  { id: 'wh', label: 'wh', asIn: 'whale', spellings: ['wh'], level: 4, practice: true, phoneme: 'w', hue: 95,
    words: 'when ⏰ | which 🤔 | whisk 🥄 | whip 🌀 | whiff | whim | whizz | whack | wheat 🌾 @5 | wheel 🎡 @5 | whisper 🤫 @6 | whiskers 🐱 @6 | white ⬜ @7 | whale 🐋 @7 | wheeze @7 | where 📍 @8',
    silly: 'whilp | whad | whof | whaf | whink | whog | whag | whilt | whod | whuk' },
  /* ph is on the school's sheet but not in the eight-level program. Kept here,
     grouped with the level 4 digraphs it is taught alongside. */
  { id: 'ph', label: 'ph', asIn: 'phone', spellings: ['ph'], level: 4, practice: true, phoneme: 'f', hue: 45,
    words: 'graph 📈 | phantom 👻 | alphabet 🔤 | dolphin 🐬 | elephant 🐘 | orphan @6 | morph @6 | nephew @5 | gopher @7 | phone 📱 @7 | photo 📷 @7 | trophy 🏆 @7 | phonics @7 | phrase @7 | triumph @7 | sphere @8',
    silly: 'phelt | pheft | phelp | phich | phist | phid | phal | pham | phan | phup' },
  { id: 'soft-g', label: 'g (gent)', asIn: 'gent', spellings: ['g'], level: 4, practice: true, phoneme: 'j', hue: 255,
    words: 'gem 💎 | gent | gel | magic ✨ | gentle 🕊 | village 🏘 | digit | rigid | [g]inger @6 | germ @6 | giraffe 🦒 @6 | orange 🍊 @6 | large @6 | giant 🗿 @7 | page 📄 @7 | cage 🐦 @7 | huge @7 | brid[g]e 🌉 @8',
    silly: 'fagel | fagil | tegel | tegil | fagen | mugin | mugen | regit | mugil | logit' },
  { id: 'soft-c', label: 'c (circle)', asIn: 'circle', spellings: ['c'], level: 4, practice: true, phoneme: 's', hue: 186,
    words: 'cent 🪙 | pencil ✏️ | dance 💃 | prince 👑 | since | fence 🚧 | mince | cinema 🎬 | [c]ircle ⭕ @6 | [c]ircus 🎪 @6 | city 🏙 @7 | ice 🧊 @7 | mice 🐭 @7 | race 🏁 @7 | face 😊 @7 | celery 🥬 @7',
    silly: 'fucit | fucet | zacit | zacet | tecet | kucet | pacit | docil | docel | docin' },
  { id: 'gg', label: 'gg', asIn: 'egg', spellings: ['gg'], level: 4, practice: false, phoneme: 'g' },
  { id: 'bb', label: 'bb', asIn: 'rabbit', spellings: ['bb'], level: 4, practice: false, phoneme: 'b' },
  { id: 'tt', label: 'tt', asIn: 'butter', spellings: ['tt'], level: 4, practice: false, phoneme: 't' },
  { id: 'rr', label: 'rr', asIn: 'carrot', spellings: ['rr'], level: 4, practice: false, phoneme: 'r' },
  { id: 'pp', label: 'pp', asIn: 'apple', spellings: ['pp'], level: 4, practice: false, phoneme: 'p' },
  { id: 'dd', label: 'dd', asIn: 'ladder', spellings: ['dd'], level: 4, practice: false, phoneme: 'd' },
  { id: 'mm', label: 'mm', asIn: 'hammer', spellings: ['mm'], level: 4, practice: false, phoneme: 'm' },

  /* ── Level 5 — the first vowel teams ───────────────────────────────────── */
  { id: 'ai', label: 'ai', asIn: 'trail', spellings: ['ai'], level: 5, practice: true, phoneme: 'ai', hue: 14, group: 'ai-ay',
    words: 'rain 🌧 | train 🚂 | snail 🐌 | nail 🔩 | chain ⛓ | paint 🎨 | tail 🐕 | sail ⛵ | main | plain | trail 🥾 | brain 🧠 | drain | grain 🌾 | afraid 😨 | waiting ⏳ | wait',
    silly: 'prail | plaip | praik | vaid | vaig | plaim | smaid | vaif | plail | smaig' },
  { id: 'ay', label: 'ay', asIn: 'play', spellings: ['ay'], level: 5, practice: true, phoneme: 'ai', hue: 40, group: 'ai-ay',
    words: 'day ☀️ | play ⚽ | tray 🍽 | hay 🌾 | crayon 🖍 | spray 💦 | clay 🏺 | stay 🛑 | away | today | always | may | say | way | pay 💰 | lay | birthday 🎂 @6',
    silly: 'shray | vay | snay | zay | skay | thay | glay | thray | klay | smay' },
  { id: 'ee', label: 'ee', asIn: 'tree', spellings: ['ee'], level: 5, practice: true, phoneme: 'ee', hue: 206, group: 'ee-ea',
    words: 'bee 🐝 | tree 🌳 | sheep 🐑 | feet 🦶 | queen 👑 | cheese 🧀 | three 3️⃣ | green 🟢 | sleep 😴 | street 🛣 | teeth 🦷 | week 📅 | keep | seed 🌱 | deep | speed 🏎 | sweet 🍬 | asleep 😴 | keeper 🧤 @6',
    silly: 'zeep | shreet | kleest | freend | zeet | pleest | greep | fleend | kleend | greel' },
  { id: 'ea', label: 'ea', asIn: 'beach', spellings: ['ea'], level: 5, practice: true, phoneme: 'ee', hue: 158, group: 'ee-ea',
    words: 'sea 🌊 | leaf 🍃 | peas 🫛 | meat 🥩 | beach 🏖 | seal 🦭 | bean 🫘 | dream 💭 | clean 🧼 | speak 🗣 | eating 🍽 | team | heat 🔥 | cream 🍦 | east | read 📖 | teacher 👩‍🏫 @6',
    silly: 'kleab | flean | sweag | fleal | sweaf | drean | fleak | swead | dreal | sweak' },
  { id: 'ie', label: 'ie', asIn: 'pie', spellings: ['ie'], level: 5, practice: true, phoneme: 'igh', hue: 330, group: 'long-i',
    words: 'pie 🥧 | tie 👔 | lie | cries 😢 | cried 😢 | tried | fried 🍳 | dried | flies 🪰 | tries | spies 🕵 | skies 🌌 | replies | magpie 🐦 | necktie 👔 | denies',
    silly: 'sniet | shriest | ziep | bliest | flien | sniep | fliem | fliel | ziet | fliek' },
  { id: 'igh', label: 'igh', asIn: 'sight', spellings: ['igh'], level: 5, practice: true, phoneme: 'igh', hue: 90, group: 'long-i',
    words: 'light 💡 | night 🌙 | right ➡️ | sight 👀 | might | fight 🥊 | tight | high ⬆️ | sigh 😮‍💨 | bright ☀️ | flight ✈️ | fright 😱 | thigh 🦵 | knight 🤺 | slight | delight',
    silly: 'vight | clight | scright | thight | shight | tright | dright | stright | pright | klight' },
  { id: 'oa', label: 'oa', asIn: 'boat', spellings: ['oa'], level: 5, practice: true, phoneme: 'oa', hue: 270, group: 'long-o',
    words: 'boat ⛵ | coat 🧥 | goat 🐐 | road 🛣 | toast 🍞 | soap 🧼 | float | throat | coach 🚌 | cloak | roast | soak | load | foal 🐴 | oak 🌳 | goal ⚽',
    silly: 'kloag | proast | groad | kload | throab | shroap | groaf | throad | groag | choast' },
  { id: 'ow-slow', label: 'ow (slow)', asIn: 'slow', spellings: ['ow'], level: 5, practice: true, phoneme: 'oa', hue: 230, group: 'long-o',
    words: 'slow 🐌 | snow ❄️ | grow 🌱 | show | blow 💨 | low | bowl 🥣 | throw | glow ✨ | window 🪟 | yellow 💛 | pillow 🛏 | elbow 💪 | shadow | rainbow 🌈 | crow 🐦',
    silly: 'skow | klow | twow | swow | spow | zow | thow | smow' },
  { id: 'ew-few', label: 'ew (few)', asIn: 'few', spellings: ['ew'], level: 5, practice: true, phoneme: 'yoo', hue: 65,
    words: 'few | new 🆕 | dew 💧 | pew | view 👀 | hew | mew 🐱 | skew | newt 🦎 | nephew | newspaper 📰 | curfew @6',
    silly: 'glew | swew | twew | vew | prew | klew | zew | frew | snew' },
  { id: 'ue-cue', label: 'ue (cue)', asIn: 'cue', spellings: ['ue'], level: 5, practice: true, phoneme: 'yoo', hue: 185,
    words: 'cue 🎱 | due | hue 🎨 | value | rescue 🛟 | statue 🗽 | venue | issue | tissue 🤧 | continue | avenue | argue @6',
    silly: 'shrue | swue | prue | smue | thue | strue | zue | brue | twue | klue' },

  /* ── Level 6 — diphthongs and r-controlled vowels ──────────────────────── */
  { id: 'oi', label: 'oi', asIn: 'soil', spellings: ['oi'], level: 6, practice: true, phoneme: 'oi', hue: 20, group: 'oi-oy',
    words: 'oil 🛢 | coin 🪙 | join | point 👉 | soil 🌱 | boil ♨️ | spoil | coil | noise 🔊 | voice 🗣 | choice | moist | joint | toilet 🚽 | poison ☠️ | avoid',
    silly: 'spoind | troip | proip | gloind | zoit | proit | twoip | zoip | shroind | twoit' },
  { id: 'oy', label: 'oy', asIn: 'boy', spellings: ['oy'], level: 6, practice: true, phoneme: 'oi', hue: 48, group: 'oi-oy',
    words: 'boy 👦 | toy 🧸 | joy 😊 | enjoy | royal 👑 | loyal | annoy | destroy | oyster 🦪 | employ | voyage 🚢 | cowboy 🤠',
    silly: 'groy | shoy | thoy | proy | floy | voy | smoy | shroy | zoy | kloy' },
  { id: 'ow-cow', label: 'ow (cow)', asIn: 'cow', spellings: ['ow'], level: 6, practice: true, phoneme: 'ow', hue: 105, group: 'ou-ow',
    words: 'cow 🐄 | now | how | down ⬇️ | town 🏘 | brown 🟤 | crown 👑 | owl 🦉 | flower 🌸 | power 💪 | shower 🚿 | clown 🤡 | growl | howl 🐺 | towel 🧻 | crowd 👥',
    silly: 'spownd | thownd | klownd | growt | vownd | browt | shrowt | shrown | shrowl | frowd' },
  { id: 'ou-loud', label: 'ou (loud)', asIn: 'loud', spellings: ['ou'], level: 6, practice: true, phoneme: 'ow', hue: 130, group: 'ou-ow',
    words: 'loud 🔊 | cloud ☁️ | round | sound 🔊 | found | ground | mouth 👄 | south | shout | count 🔢 | house 🏠 | mouse 🐭 | out | about | sprout 🌱 | scout',
    silly: 'gloun | smound | gloul | broust | choup | choun | choul | gloup | floust | choud' },
  { id: 'ir', label: 'ir', asIn: 'stir', spellings: ['ir'], level: 6, practice: true, phoneme: 'ur', hue: 195, group: 'er-ir-ur',
    words: 'bird 🐦 | girl 👧 | shirt 👕 | third | dirt | first | thirst | birthday 🎂 | stir | sir | skirt 👗 | circus 🎪 | thirteen | swirl | twirl | firm',
    silly: 'vird | strirnd | trirst | twirm | grirp | brirm | virb | twirn | brirl | twirst' },
  { id: 'er', label: 'er', asIn: 'term', spellings: ['er'], level: 6, practice: true, phoneme: 'ur', hue: 215, group: 'er-ir-ur',
    words: 'her | term | herd 🦌 | fern 🌿 | verb | germ | perch 🐦 | stern | person 🧑 | never | winter ❄️ | summer ☀️ | water 💧 | sister 👧 | letter ✉️ | under',
    silly: 'kler | smer | ther | sher | bler | grer | pler | twer | screr | drer' },
  { id: 'ur', label: 'ur', asIn: 'turn', spellings: ['ur'], level: 6, practice: true, phoneme: 'ur', hue: 240, group: 'er-ir-ur',
    words: 'turn | burn 🔥 | hurt 🤕 | curl | church ⛪ | purse 👛 | nurse 👩‍⚕️ | burst | surf 🏄 | curve | purple 💜 | turkey 🦃 | curtain | further | burger 🍔 | Thursday',
    silly: 'grurb | flurnd | churd | swurst | grurd | churb | brurt | grurf | grurg | brurp' },
  { id: 'oo-moon', label: 'oo (moon)', asIn: 'moon', spellings: ['oo'], level: 6, practice: true, phoneme: 'oo', hue: 275, group: 'oo',
    words: 'moon 🌙 | food 🍔 | soon | pool 🏊 | room 🚪 | zoo 🦁 | boot 👢 | tooth 🦷 | spoon 🥄 | balloon 🎈 | broom 🧹 | school 🏫 | smooth | roof 🏠 | noon | cool 😎 | shoot ⚽ @6',
    silly: 'shroop | shoob | ploot | shroot | shroond | smoost | stroot | shoof | shoog | voond' },
  { id: 'oo-book', label: 'oo (book)', asIn: 'book', spellings: ['oo'], level: 6, practice: true, phoneme: 'oo-short', hue: 300, group: 'oo',
    words: 'book 📖 | look 👀 | cook 👨‍🍳 | foot 🦶 | good 👍 | wood 🪵 | hook 🪝 | took | stood | wool 🧶 | hood | shook | brook | crook | cookie 🍪 | football ⚽',
    silly: 'proost | shroond | throond | floost | throost | bloond | choost | skoond | bloon | broot' },
  { id: 'or', label: 'or', asIn: 'for', spellings: ['or'], level: 6, practice: true, phoneme: 'or', hue: 335,
    words: 'for | fork 🍴 | corn 🌽 | horse 🐴 | short | sport ⚽ | storm 🌩 | north | born | morning 🌅 | forest 🌲 | order | torch 🔦 | sort | port ⚓ | horn 📯',
    silly: 'throrp | skorl | shorst | skork | snornd | sporst | thrort | vorp | klorb | shrort' },
  { id: 'ar', label: 'ar', asIn: 'star', spellings: ['ar'], level: 6, practice: true, phoneme: 'ar', hue: 355,
    words: 'star ⭐ | car 🚗 | farm 🚜 | park 🏞 | arm 💪 | card 🃏 | dark 🌑 | hard | shark 🦈 | start | garden 🌷 | market | barn 🏚 | yard | sharp | smart 🧠',
    silly: 'blarm | flart | blarl | flark | blark | varst | blarg | flarn | skarb | sharnd' },

  /* ── Level 7 — split digraphs and open vowels ──────────────────────────────
     A split digraph is two pieces with a consonant between, so both pieces are
     bracketed: c[a]k[e]. The app underlines each piece on its own. */
  { id: 'a-e', label: 'a_e', asIn: 'cake', spellings: ['a_e'], level: 7, practice: true, phoneme: 'ai', hue: 30,
    words: 'c[a]k[e] 🎂 | s[a]v[e] | n[a]m[e] | g[a]m[e] 🎮 | l[a]t[e] | g[a]t[e] 🚪 | m[a]k[e] | sn[a]k[e] 🐍 | pl[a]t[e] 🍽 | wh[a]l[e] 🐋 | gr[a]p[e] 🍇 | sh[a]p[e] | c[a]v[e] 🕳 | f[a]c[e] 😊 | r[a]c[e] 🏁 | pl[a]n[e] ✈️ | t[a]p[e] 📼',
    silly: 'sn[a]f[e] | sm[a]b[e] | gl[a]p[e] | kl[a]k[e] | pr[a]v[e] | ch[a]t[e] | sh[a]b[e] | z[a]t[e] | sw[a]m[e] | bl[a]g[e]' },
  { id: 'e-e', label: 'e_e', asIn: 'these', spellings: ['e_e'], level: 7, practice: true, phoneme: 'ee', hue: 200,
    words: 'th[e]s[e] | th[e]m[e] | sc[e]n[e] 🎬 | [e]v[e] | g[e]n[e] 🧬 | compl[e]t[e] | extr[e]m[e] | del[e]t[e] | athl[e]t[e] 🏃 | concr[e]t[e] | comp[e]t[e] | stamp[e]d[e] 🐃',
    silly: 'bl[e]v[e] | z[e]n[e] | scr[e]s[e] | sn[e]l[e] | tr[e]v[e] | thr[e]b[e] | dr[e]b[e] | ch[e]z[e] | sp[e]d[e] | fl[e]g[e]' },
  { id: 'i-e', label: 'i_e', asIn: 'bike', spellings: ['i_e'], level: 7, practice: true, phoneme: 'igh', hue: 340,
    words: 'b[i]k[e] 🚲 | t[i]m[e] ⏰ | f[i]v[e] 5️⃣ | n[i]n[e] 9️⃣ | k[i]t[e] 🪁 | r[i]d[e] | s[i]d[e] | l[i]n[e] | sm[i]l[e] 😊 | wh[i]t[e] ⬜ | sl[i]d[e] 🛝 | pr[i]z[e] 🏆 | m[i]c[e] 🐭 | [i]c[e] 🧊 | w[i]d[e] | sh[i]n[e] ✨',
    silly: 'gr[i]b[e] | tw[i]v[e] | th[i]t[e] | sw[i]z[e] | sm[i]b[e] | thr[i]s[e] | str[i]m[e] | tr[i]v[e] | cl[i]f[e] | sk[i]k[e]' },
  { id: 'o-e', label: 'o_e', asIn: 'bone', spellings: ['o_e'], level: 7, practice: true, phoneme: 'oa', hue: 265,
    words: 'b[o]n[e] 🦴 | h[o]m[e] 🏠 | n[o]s[e] 👃 | r[o]s[e] 🌹 | st[o]n[e] 🪨 | ph[o]n[e] 📱 | n[o]t[e] 📝 | h[o]l[e] 🕳 | r[o]p[e] 🪢 | sm[o]k[e] 💨 | gl[o]b[e] 🌍 | th[o]s[e] | st[o]v[e] 🔥 | j[o]k[e] 😂 | c[o]n[e] 🍦 | cl[o]s[e]',
    silly: 'sk[o]t[e] | fr[o]n[e] | pl[o]l[e] | kl[o]n[e] | bl[o]t[e] | sh[o]b[e] | br[o]d[e] | z[o]v[e] | tw[o]f[e] | fl[o]p[e]' },
  { id: 'u-e', label: 'u_e', asIn: 'cube', spellings: ['u_e'], level: 7, practice: true, phoneme: 'yoo', hue: 115,
    words: 'c[u]b[e] 🧊 | t[u]b[e] 🚇 | h[u]g[e] | J[u]n[e] | r[u]l[e] 📏 | fl[u]t[e] 🪈 | m[u]l[e] 🐴 | c[u]t[e] 🥰 | [u]s[e] | t[u]n[e] 🎵 | d[u]n[e] 🏜 | pr[u]n[e] 🍑 | cost[u]m[e] 🎭 | vol[u]m[e] 🔊 | perf[u]m[e] 🌸 | incl[u]d[e]',
    silly: 'z[u]k[e] | tw[u]z[e] | cl[u]n[e] | gl[u]l[e] | v[u]f[e] | fl[u]n[e] | sn[u]m[e] | sk[u]m[e] | gr[u]g[e] | th[u]s[e]' },
  { id: 'a-baby', label: 'a (baby)', asIn: 'baby', spellings: ['a'], level: 7, practice: true, phoneme: 'ai', hue: 60,
    words: 'baby 👶 | table 🪑 | paper 📄 | apron | lady 👩 | acorn 🌰 | radio 📻 | bacon 🥓 | label | [a]pricot 🍑 | n[a]ture 🌿 | st[a]tion 🚉',
    silly: 'glab | swand | brap | swak | glan | swal | glal | glak | thand | shrast' },
  { id: 'e-we', label: 'e (we)', asIn: 'we', spellings: ['e'], level: 7, practice: true, phoneme: 'ee', hue: 170,
    words: 'we | be | he | me | she | [e]ven | evil | equal | email 📧 | emu 🦤 | zebra 🦓 | s[e]cret 🤫 | f[e]male | b[e]gin',
    silly: 'cheb | bleg | ven | cheg | vel | vem | ched | chend | veb | chek' },
  { id: 'y-funny', label: 'y (funny)', asIn: 'funny', spellings: ['y'], level: 7, practice: true, phoneme: 'ee', hue: 310,
    words: 'funny 😂 | happy 😊 | sunny ☀️ | baby 👶 | puppy 🐶 | city 🏙 | party 🎉 | story 📖 | family 👨‍👩‍👧 | jelly 🍮 | penny 🪙 | lucky 🍀 | windy 🌬 | silly 🤪 | candy 🍬 | pretty',
    silly: 'shey | shuy | shoy | vey | vuy | griy | groy | vay | viy | gruy' },
  { id: 'i-find', label: 'i (find)', asIn: 'find', spellings: ['i'], level: 7, practice: true, phoneme: 'igh', hue: 10,
    words: 'find | kind | mind | beh[i]nd | child 🧒 | wild | mild | blind | climb 🧗 | pint | island 🏝 | silent | tiger 🐯 | spider 🕷 | item | f[i]nal',
    silly: 'thrin | drin | thrind | thrit | glip | glin | klist | glil | blim | glik' },
  { id: 'y-sky', label: 'y (sky)', asIn: 'sky', spellings: ['y'], level: 7, practice: true, phoneme: 'igh', hue: 235,
    words: 'sky 🌌 | fly 🪰 | cry 😢 | try | why | my | by | dry | shy | sly | spy 🕵 | reply | deny | apply | multipl[y] | occup[y]',
    silly: 'thruy | threy | fluy | throy | driy | floy | druy | droy | skey | skay' },
  { id: 'o-go', label: 'o (go)', asIn: 'go', spellings: ['o'], level: 7, practice: true, phoneme: 'oa', hue: 145,
    words: 'go | no | so | open 🚪 | over | old | cold 🥶 | gold 🥇 | hold | told | most | post 📮 | both | only | oval | hotel 🏨',
    silly: 'drot | vop | glol | vost | shrot | glon | shrop | glod | glog | drob' },

  /* ── Level 8 ───────────────────────────────────────────────────────────── */
  { id: 'aw', label: 'aw', asIn: 'draw', spellings: ['aw'], level: 8, practice: true, phoneme: 'or', hue: 50,
    words: 'draw ✏️ | saw 🪚 | paw 🐾 | law ⚖️ | jaw | claw 🦞 | straw 🥤 | lawn 🌱 | yawn 🥱 | dawn 🌅 | crawl | shawl | prawn 🦐 | hawk 🦅 | awful | seesaw',
    silly: 'swaw | smaw | glaw | shraw | praw | zaw | fraw | klaw | plaw | graw' },
  { id: 'ew-drew', label: 'ew (drew)', asIn: 'drew', spellings: ['ew'], level: 8, practice: true, phoneme: 'oo', hue: 135,
    words: 'drew | grew | blew 💨 | chew 😋 | threw | crew 🚢 | flew ✈️ | screw 🔩 | knew | brew ☕ | stew 🍲 | jewel 💎',
    silly: 'twew | prew | glew | snew | swew | frew | vew | klew | zew' },
  { id: 'ou-touch', label: 'ou (touch)', asIn: 'touch', spellings: ['ou'], level: 8, practice: true, phoneme: 'u', hue: 290,
    words: 'touch 👆 | double | trouble | country 🌍 | young 🧒 | cousin | enough | rough | tough | couple | southern | nourish',
    silly: 'floub | twoub | gloust | twouf | twoug | twoud | brouk | pround | twouk | floup' },
  { id: 'air', label: 'air', asIn: 'chair', spellings: ['air'], level: 8, practice: true, phoneme: 'air', hue: 15,
    words: 'chair 🪑 | hair 💇 | air 💨 | fair 🎡 | pair 👟 | stair 🪜 | repair 🔧 | airport ✈️ | dairy 🥛 | fairy 🧚 | staircase | hairy',
    silly: 'thair | skair | spair | scrair | twair | shair | strair | clair | frair | drair' },
  { id: 'are', label: 'are', asIn: 'dare', spellings: ['are'], level: 8, practice: true, phoneme: 'air', hue: 345,
    words: 'dare | care | share | hare 🐇 | bare | square ⬛ | scare 😱 | stare 👀 | spare | prepare | aware | compare',
    silly: 'scrare | prare | strare | thare | frare | skare | trare | grare | plare | klare' },
  { id: 'ear', label: 'ear (pear)', asIn: 'pear', spellings: ['ear'], level: 8, practice: true, phoneme: 'air', hue: 190,
    words: 'pear 🍐 | bear 🐻 | wear 👕 | tear | swear | underwear | footwear | forbear | bearskin | wearing | tearing | swearing',
    silly: 'brear | threar | vear | strear | prear | flear | snear | klear | grear | zear' },
  { id: 'eer', label: 'eer', asIn: 'cheer', spellings: ['eer'], level: 8, practice: true, phoneme: 'eer', hue: 220,
    words: 'cheer 🎉 | deer 🦌 | peer | steer | jeer | sheer | career | engineer 👷 | volunteer | pioneer | reindeer 🦌 | cheerful | steering',
    silly: 'threer | preer | theer | cleer | dreer | greer | pleer | gleer | zeer | screer' },
  { id: 'ore', label: 'ore', asIn: 'more', spellings: ['ore'], level: 8, practice: true, phoneme: 'or', hue: 75,
    words: 'more | store 🏪 | score ⚽ | before | shore 🏖 | snore 😴 | chore | bore | core 🍎 | explore 🔭 | ignore | adore',
    silly: 'twore | shrore | drore | throre | plore | zore | grore | brore | thore | vore' },
  { id: 'dge', label: 'dge', asIn: 'edge', spellings: ['dge'], level: 8, practice: true, phoneme: 'j', hue: 260,
    words: 'edge | bridge 🌉 | fudge 🍫 | judge 👨‍⚖️ | badge 🎖 | hedge 🌿 | ledge | dodge | budge | lodge | smudge | porridge 🥣',
    silly: 'skadge | tradge | skodge | fredge | klidge | plidge | shudge | shadge | shidge | klodge' },
  { id: 'tch', label: 'tch', asIn: 'match', spellings: ['tch'], level: 8, practice: true, phoneme: 'ch', hue: 110,
    words: 'match 🔥 | catch ⚾ | watch ⌚ | witch 🧙 | ditch | patch 🩹 | pitch ⚾ | switch 💡 | stitch 🧵 | scratch | kitchen 🍳 | butcher',
    silly: 'sputch | skatch | twotch | blatch | zutch | vitch | platch | strutch | tritch | snotch' },

  /* ── Level 9 — other ways to write a vowel ──────────────────────────────
     Past the school's eight levels: the vowel sounds he knows, in spellings
     he has not met yet (ey in key, eigh in eight), and the letters he knows
     saying another sound (ea in head, ie in field, ue in blue). */
  { id: 'ey-key', label: 'ey (key)', asIn: 'key', spellings: ['ey'], level: 9, practice: true, phoneme: 'ee', hue: 28,
    words: 'key 🔑 | donkey 🫏 | hockey 🏑 | jockey 🏇 | valley 🏞 | chimney | trolley 🛒 | turkey 🦃 | kidney | alley | parsley 🌿 | jersey 👕 | barley | pulley | monkey 🐒 @10 | money 💰 @10 | honey 🍯 @10',
    silly: 'zanley | pimkey | dobney | glumpey | tibbey | mipley | frodkey | lansey | wogley | yuntey' },
  { id: 'ue-blue', label: 'ue (blue)', asIn: 'blue', spellings: ['ue'], level: 9, practice: true, phoneme: 'oo', hue: 248,
    words: 'blue 🔵 | glue | clue 🔍 | true ✅ | untrue | bluebell 🔔 | bluebird 🐦 | blueberry 🫐 | blueprint | blues | clues | Tuesday',
    silly: 'frue | thrue | scrue | skue | snue | drue | splue | chue' },
  { id: 'ie-field', label: 'ie (field)', asIn: 'field', spellings: ['ie'], level: 9, practice: true, phoneme: 'ee', hue: 320,
    words: 'field 🏟 | chief | thief 🦹 | shield 🛡 | piece 🧩 | brief | priest | shriek 😱 | niece | yield | belief | goalie 🥅 | genie 🧞 | brownie 🍫 | hoodie | pixie | birdie',
    silly: 'briet | chiep | briep | chiet | skiet | twiep | briel | scrief | briem | scrieg' },
  { id: 'ea-head', label: 'ea (head)', asIn: 'head', spellings: ['ea'], level: 9, practice: true, phoneme: 'e', hue: 168,
    words: 'head | bread 🍞 | spread | thread 🧵 | breath | feather 🪶 | heavy | ready | weather 🌦 | sweat 💦 | instead | breakfast 🥞 | meadow | leather | deaf | health | sweater 🧥 | steady | headache 🤕 @10',
    silly: 'smead | glead | spead | treath | gleather | sneavy | pready | zeady | kleather | dreath' },
  { id: 'oe', label: 'oe', asIn: 'toe', spellings: ['oe'], level: 9, practice: true, phoneme: 'oa', hue: 80,
    words: 'toe 🦶 | toes | hoe | goes | doe 🦌 | tiptoe | tiptoes | oboe | mistletoe | potatoes 🥔 | tomatoes 🍅 | dominoes | echoes @10',
    silly: 'droe | stroe | skoe | swoe | smoe | scroe | spoe | proe | gloe | choe' },
  { id: 'au', label: 'au', asIn: 'haul', spellings: ['au'], level: 9, practice: true, phoneme: 'or', hue: 2,
    words: 'haul | haunt | launch 🚀 | sauce | saucer 🛸 | pause ⏸ | cause | author ✍️ | fault | vault | astronaut 👩‍🚀 | dinosaur 🦖 | laundry 🧺 | applause 👏',
    silly: 'smaust | swaund | klaut | swaust | klaup | smaund | draust | vaup | clauf | claug' },
  { id: 'eigh', label: 'eigh', asIn: 'eight', spellings: ['eigh'], level: 9, practice: true, phoneme: 'ai', hue: 120,
    words: 'eight 8️⃣ | eighty | eighteen | eighth | weigh ⚖️ | weighs | weight 🏋️ | sleigh 🛷 | sleighs | neigh 🐴 | neighbour 🏘 | freight 🚂 | lightweight | heavyweight',
    silly: 'zeigh | breigh | pleigh | streigh | gleigh | sheigh | meight | dreight | kleight | treigh' },

  /* ── Level 10 — letters that are silent, or say another sound ───────────
     kn, wr and mb, where a letter says nothing; ch in school, y in gym; and
     a after a w (wasp) and o in son, the a and o he knows saying o and u. */
  { id: 'kn', label: 'kn', asIn: 'knee', spellings: ['kn'], level: 10, practice: true, phoneme: 'n', hue: 300,
    words: 'knee 🦵 | knees | kneel | knelt | knock 🚪 | knot 🪢 | knit 🧶 | knife 🔪 | knight 🤺 | knuckle | knapsack 🎒 | kneecap | knew | known',
    silly: 'knist | knint | knilt | knelp | knemp | knent | knul | knum | knun | knat' },
  { id: 'wr', label: 'wr', asIn: 'write', spellings: ['wr'], level: 10, practice: true, phoneme: 'r', hue: 40,
    words: 'write ✍️ | wrote | wrap 🎁 | wrist | wreck | wren 🐦 | wrong ❌ | wriggle 🪱 | wrestle 🤼 | wrinkle | wreath 🎄 | written | wrench 🔧',
    silly: 'wrust | wreb | wruft | wrund | wrik | wril | wrel | wrim | wrem | wrop' },
  { id: 'mb', label: 'mb', asIn: 'lamb', spellings: ['mb'], level: 10, practice: true, phoneme: 'm', hue: 180,
    words: 'lamb 🐑 | lambs | comb | combs | thumb 👍 | thumbs | climb 🧗 | climber | crumb | crumbs | numb | limb | limbs | plumber 🔧',
    silly: 'blomb | snumb | pramb | swemb | smomb | twomb | snimb | scrumb | gramb | snemb' },
  { id: 'ch-school', label: 'ch (school)', asIn: 'school', spellings: ['ch'], level: 10, practice: true, phoneme: 'k', hue: 350,
    words: 'school 🏫 | chemist 💊 | chorus | anchor ⚓ | echo | stomach | character | chaos | orchid 🌸 | ache | chrome | monarch 🦋 | mechanic 🔧 | orchestra 🎻 | scheme | headache 🤕 | Christmas 🎄',
    silly: 'chrob | chrast | chrip | chrem | chrund | chrolt | schom | scheg | schib | chrup' },
  { id: 'y-gym', label: 'y (gym)', asIn: 'gym', spellings: ['y'], level: 10, practice: true, phoneme: 'i', hue: 220,
    words: 'gym 🏋️ | gymnast 🤸 | myth | pyramid 🔺 | crystal 💎 | system | symbol | lyric | m[y]stery | oxygen | syrup | typical | cylinder',
    silly: 'zym | blym | glyp | flym | snym | thryp | dryn | plym | crym | slym' },
  { id: 'a-wasp', label: 'a (wasp)', asIn: 'wasp', spellings: ['a'], level: 10, practice: true, phoneme: 'o', hue: 95,
    words: 'wasp 🐝 | wash 🧼 | want | watch ⌚ | swan 🦢 | swap | wand 🪄 | wander | squash 🎾 | squad | squat | swamp | wallet 👛 | waffle 🧇 | swallow | w[a]llaby 🦘',
    silly: 'wath | swaft | squaz | wamp | wanch | squan | swaz | wanf | squaft | squand' },
  { id: 'o-son', label: 'o (son)', asIn: 'son', spellings: ['o'], level: 10, practice: true, phoneme: 'u', hue: 265,
    words: 'son 👦 | ton | won | mother 👩 | brother 👦 | month 📅 | Monday | money 💰 | honey 🍯 | monkey 🐒 | front | wonder | nothing | other | oven | glove 🧤 | above | cover | sponge 🧽 | among',
    silly: 'glother | smonth | plonday | flonkey | drother | smon | glon | blove | thronder | sponder' },
];

/*  ── The sounds themselves ─────────────────────────────────────────────────
 *  What a teacher says for each sound when there is no word around it: "sss",
 *  "mmm", "sh". A stop sound is short with no "uh" after it ("b", not "buh"),
 *  and a long vowel is its sound ("ai" as in rain), never a letter's name.
 *
 *  Several spellings share one sound (ai, ay, a_e and the a in baby are all
 *  `ai`), so each sound is recorded once (public/audio/sounds/, its own
 *  manifest, never shared with a word: the sound "a" and the word "a" are two
 *  different clips). The content test checks each sound's `asIn` word really
 *  has the phoneme, against the CMU dictionary.
 *
 *    ipa      the sound in broad IPA, with length marks; written between
 *             slashes it is what Eleven v4 is asked to say
 *    say      a spelling a voice reads as the bare sound ("shhh"), where one
 *             exists; stops and short vowels have none
 *    stop     said short and clipped: it cannot be held
 *    arpabet  the same sound in the CMU dictionary (American), for the test
 */
export interface PhonemeSpec {
  ipa: string;
  say?: string;
  stop?: boolean;
  arpabet: string[];
}

export const PHONEMES: Record<string, PhonemeSpec> = {
  /* consonants that can be held */
  s: { ipa: 's', say: 'sss', arpabet: ['S'] },
  z: { ipa: 'z', say: 'zzz', arpabet: ['Z'] },
  f: { ipa: 'f', say: 'fff', arpabet: ['F'] },
  v: { ipa: 'v', say: 'vvv', arpabet: ['V'] },
  m: { ipa: 'm', say: 'mmm', arpabet: ['M'] },
  n: { ipa: 'n', say: 'nnn', arpabet: ['N'] },
  ng: { ipa: 'ŋ', say: 'ng', arpabet: ['NG'] },
  l: { ipa: 'l', say: 'lll', arpabet: ['L'] },
  r: { ipa: 'ɹ', say: 'rrr', arpabet: ['R'] },
  sh: { ipa: 'ʃ', say: 'shhh', arpabet: ['SH'] },
  th: { ipa: 'θ', say: 'thhh', arpabet: ['TH'] },
  dh: { ipa: 'ð', arpabet: ['DH'] },
  h: { ipa: 'h', say: 'hhh', arpabet: ['HH'] },
  w: { ipa: 'w', arpabet: ['W'] },
  y: { ipa: 'j', arpabet: ['Y'] },
  /* stops, and the two pairs a teacher says as one */
  p: { ipa: 'p', stop: true, arpabet: ['P'] },
  b: { ipa: 'b', stop: true, arpabet: ['B'] },
  t: { ipa: 't', stop: true, arpabet: ['T'] },
  d: { ipa: 'd', stop: true, arpabet: ['D'] },
  k: { ipa: 'k', stop: true, arpabet: ['K'] },
  g: { ipa: 'ɡ', stop: true, arpabet: ['G'] },
  ch: { ipa: 'tʃ', stop: true, arpabet: ['CH'] },
  j: { ipa: 'dʒ', stop: true, arpabet: ['JH'] },
  ks: { ipa: 'ks', stop: true, arpabet: ['K S'] },
  kw: { ipa: 'kw', stop: true, arpabet: ['K W'] },
  /* short vowels */
  a: { ipa: 'æ', arpabet: ['AE'] },
  e: { ipa: 'e', arpabet: ['EH'] },
  i: { ipa: 'ɪ', arpabet: ['IH'] },
  o: { ipa: 'ɒ', arpabet: ['AA', 'AO'] },
  u: { ipa: 'ʌ', arpabet: ['AH'] },
  'oo-short': { ipa: 'ʊ', arpabet: ['UH'] },
  /* long vowels */
  ai: { ipa: 'eɪ', say: 'ay', arpabet: ['EY'] },
  ee: { ipa: 'iː', say: 'eee', arpabet: ['IY'] },
  igh: { ipa: 'aɪ', say: 'eye', arpabet: ['AY'] },
  oa: { ipa: 'əʊ', say: 'oh', arpabet: ['OW'] },
  yoo: { ipa: 'juː', say: 'you', arpabet: ['Y UW'] },
  oo: { ipa: 'uː', say: 'ooo', arpabet: ['UW'] },
  oi: { ipa: 'ɔɪ', say: 'oy', arpabet: ['OY'] },
  ow: { ipa: 'aʊ', say: 'ow', arpabet: ['AW'] },
  /* r-controlled: Australian English says no r after them */
  ur: { ipa: 'ɜː', say: 'er', arpabet: ['ER'] },
  ar: { ipa: 'ɑː', say: 'ah', arpabet: ['AA R'] },
  or: { ipa: 'ɔː', say: 'or', arpabet: ['AO R', 'AO'] },
  air: { ipa: 'eə', say: 'air', arpabet: ['EH R'] },
  eer: { ipa: 'ɪə', say: 'ear', arpabet: ['IH R'] },
};

/*  ── Word families (Word Builder) ──────────────────────────────────────────
 *  Two shapes:
 *    kind: 'rime'  — the ending is fixed, the child swaps the front.
 *                    fixed 'ain' + onset 'r' = rain.
 *    kind: 'onset' — the front is fixed, the child swaps the ending. English
 *                    only ever puts qu at the front, so a qu family has to be
 *                    this way round. fixed 'qu' + ending 'ick' = quick.
 *
 *  Every `real` entry has to be a real word and every `silly` one has to not
 *  be. The content test checks both against an English dictionary, which is
 *  how the prototype's "vain is a silly word" class of bug stays fixed.
 */
export interface FamilySpec {
  id: string;
  kind: 'rime' | 'onset';
  /** the part that stays put */
  fixed: string;
  /** the sound this family practises */
  sound: string;
  level: Level;
  real: string[];
  silly: string[];
}

export const FAMILIES: FamilySpec[] = [
  /* Levels 1-3 — simple CVC families */
  { id: 'at', kind: 'rime', fixed: 'at', sound: 'a', level: 3,
    real: ['c','b','h','m','p','r','s','f','fl','sp'], silly: ['z', 'gl', 'dw', 'sn', 'thr', 'shr'] },
  { id: 'ig', kind: 'rime', fixed: 'ig', sound: 'i', level: 3,
    real: ['b','d','f','j','p','w','tw','sw'], silly: ['gl', 'thr', 'shr', 'pl', 'dr', 'sm'] },
  { id: 'un', kind: 'rime', fixed: 'un', sound: 'u', level: 3,
    real: ['b','f','r','s','sp','st','sh'], silly: ['v', 'z', 'gl', 'thr', 'pl', 'dr'] },
  { id: 'og', kind: 'rime', fixed: 'og', sound: 'o', level: 3,
    real: ['d','f','h','j','l','b','fr','cl','sm'], silly: ['v', 'z', 'gl', 'thr', 'pl', 'shr'] },
  { id: 'ed', kind: 'rime', fixed: 'ed', sound: 'e', level: 3,
    real: ['b','f','l','r','w','sh','sl','br'], silly: ['v', 'thr', 'pr', 'sm', 'dw', 'fr'] },

  /* Level 4 — the school sheet */
  { id: 'ip', kind: 'rime', fixed: 'ip', sound: 'sh', level: 4,
    real: ['sh','ch','dr','tr','sk','fl','s','l','r','t','wh','gr'], silly: ['m', 'v', 'th', 'pl', 'fr', 'gl'] },
  { id: 'ell', kind: 'rime', fixed: 'ell', sound: 'sh', level: 4,
    real: ['sh','b','f','s','t','w','sm','sp','y','dw','sw'], silly: ['z', 'thr', 'pr', 'gl', 'fr', 'shr'] },
  { id: 'ash', kind: 'rime', fixed: 'ash', sound: 'sh', level: 4,
    real: ['c','d','m','r','b','cr','fl','sm','tr','spl','cl','st'], silly: ['z', 'v', 'th', 'gl', 'shr', 'fr'] },
  { id: 'atch', kind: 'rime', fixed: 'atch', sound: 'ch', level: 4,
    real: ['c','m','p','b','h','l','sn','scr','th'], silly: ['z', 'v', 'g', 'pl', 'shr', 'gl'] },
  { id: 'inch', kind: 'rime', fixed: 'inch', sound: 'ch', level: 4,
    real: ['p','w','f','fl','cl'], silly: ['z', 'v', 'm', 'th', 'gl', 'shr'] },
  { id: 'ing', kind: 'rime', fixed: 'ing', sound: 'ng', level: 4,
    real: ['k','r','s','w','th','br','str','sw','spr','cl','fl','st'], silly: ['v', 'gl', 'pr', 'shr', 'sm', 'fr'] },
  { id: 'ong', kind: 'rime', fixed: 'ong', sound: 'ng', level: 4,
    real: ['l','s','str','g','thr','pr'], silly: ['v', 'z', 'gl', 'shr', 'sm', 'fr'] },
  { id: 'ink', kind: 'rime', fixed: 'ink', sound: 'th-unvoiced', level: 4,
    real: ['th','p','s','w','l','dr','bl','st','m','r','k','br'], silly: ['v', 'z', 'gl', 'thr', 'fr', 'sm'] },
  { id: 'ick', kind: 'rime', fixed: 'ick', sound: 'th-unvoiced', level: 4,
    real: ['th','k','l','p','s','t','br','ch','st','tr','qu','fl'], silly: ['v', 'z', 'gl', 'shr', 'thr', 'fr'] },
  { id: 'en', kind: 'rime', fixed: 'en', sound: 'th-voiced', level: 4,
    real: ['th','h','t','p','d','m','wh','wr'], silly: ['z', 'shr', 'thr', 'sn', 'fr', 'v'] },
  { id: 'that-at', kind: 'rime', fixed: 'at', sound: 'th-voiced', level: 4,
    real: ['th','c','b','h','m','p','r','s','fl','ch','sp','v'], silly: ['z', 'gl', 'shr', 'thr', 'sn', 'sm'] },
  /* qu only ever sits at the front, so this family is the other way round. */
  { id: 'qu-front', kind: 'onset', fixed: 'qu', sound: 'qu', level: 4,
    real: ['ick','ack','ilt','iz','it','est','ill','ip','ash','ench'], silly: ['og', 'ib', 'em', 'an', 'az', 'ud'] },
  { id: 'wh-front', kind: 'onset', fixed: 'wh', sound: 'wh', level: 4,
    real: ['en','ich','isk','ip','iff','im','ack','izz'], silly: ['og', 'ib', 'ad', 'em', 'ud', 'an'] },
  { id: 'ent', kind: 'rime', fixed: 'ent', sound: 'soft-g', level: 4,
    real: ['g','s','t','w','b','d','l','r','sp','sc'], silly: ['z', 'th', 'shr', 'fr', 'pl', 'thr'] },

  /* Level 5 */
  { id: 'ain', kind: 'rime', fixed: 'ain', sound: 'ai', level: 5,
    real: ['r','m','p','g','br','ch','tr','st','dr','pl'], silly: ['z', 'sh', 'th', 'fl', 'sn', 'gl'] },
  { id: 'ail', kind: 'rime', fixed: 'ail', sound: 'ai', level: 5,
    real: ['m','s','t','n','p','r','sn','tr','fr','qu'], silly: ['z', 'sh', 'd', 'th', 'gl', 'pl'] },
  { id: 'ay', kind: 'rime', fixed: 'ay', sound: 'ay', level: 5,
    real: ['d','w','s','m','h','p','cl','pl','st','tr','gr','spr'], silly: ['z', 'v', 'th', 'gl', 'sn', 'shr'] },
  { id: 'ee', kind: 'rime', fixed: 'ee', sound: 'ee', level: 5,
    real: ['b','s','f','tr','thr','fr','gl','kn'], silly: ['pl', 'shr', 'zw', 'dw', 'spl', 'st'] },
  { id: 'eep', kind: 'rime', fixed: 'eep', sound: 'ee', level: 5,
    real: ['k','d','sh','sl','w','st','cr','b','sw','j'], silly: ['m', 'z', 'f', 'gl', 'pl', 'shr'] },
  { id: 'eat', kind: 'rime', fixed: 'eat', sound: 'ea', level: 5,
    real: ['b','h','m','n','s','tr','wh','ch','p','f'], silly: ['z', 'v', 'k', 'gl', 'shr', 'pr'] },
  { id: 'each', kind: 'rime', fixed: 'each', sound: 'ea', level: 5,
    real: ['b','r','t','p','pr','bl'], silly: ['z', 'm', 'd', 'v', 'gl', 'shr'] },
  { id: 'eel', kind: 'rime', fixed: 'eel', sound: 'wh', level: 5,
    real: ['wh','f','h','p','st','kn','r','k'], silly: ['z', 'thr', 'gl', 'sn', 'pr', 'v'] },
  { id: 'ight', kind: 'rime', fixed: 'ight', sound: 'igh', level: 5,
    real: ['l','n','r','s','m','f','t','br','fl','fr','sl'], silly: ['z', 'v', 'gl', 'pr', 'sn', 'thr'] },
  { id: 'oat', kind: 'rime', fixed: 'oat', sound: 'oa', level: 5,
    real: ['b','c','g','fl','thr','m','st','bl'], silly: ['z', 'v', 'pr', 'shr', 'sn', 'sm'] },
  { id: 'ow-slow', kind: 'rime', fixed: 'ow', sound: 'ow-slow', level: 5,
    real: ['l','r','s','t','b','m','sl','sn','gl','gr','bl','thr','sh','cr','fl','kn'],
    silly: ['z', 'dw', 'sw', 'sm', 'zw', 'tw'] },
  { id: 'ie', kind: 'rime', fixed: 'ie', sound: 'ie', level: 5,
    real: ['p','t','l','v'], silly: ['z', 'bl', 'th', 'ch', 'sn', 'gr'] },

  /* Level 6 */
  { id: 'oil', kind: 'rime', fixed: 'oil', sound: 'oi', level: 6,
    real: ['b','c','s','t','sp','br','f'], silly: ['z', 'v', 'gl', 'thr', 'shr', 'pl'] },
  { id: 'own', kind: 'rime', fixed: 'own', sound: 'ow-cow', level: 6,
    real: ['d','t','g','cl','br','cr','fr','dr'], silly: ['z', 'v', 'gl', 'shr', 'pl', 'sn'] },
  { id: 'out', kind: 'rime', fixed: 'out', sound: 'ou-loud', level: 6,
    real: ['sh','sp','tr','sc','p','cl','st','gr'], silly: ['z', 'v', 'thr', 'fr', 'pl', 'shr'] },
  { id: 'ark', kind: 'rime', fixed: 'ark', sound: 'ar', level: 6,
    real: ['b','d','h','l','m','p','sh','sp','st'], silly: ['z', 'v', 'gl', 'thr', 'pl', 'shr'] },
  { id: 'orn', kind: 'rime', fixed: 'orn', sound: 'or', level: 6,
    real: ['b','c','h','t','w','th','sc','sh'], silly: ['z', 'v', 'gl', 'pr', 'sn', 'fl'] },
  { id: 'irt', kind: 'rime', fixed: 'irt', sound: 'ir', level: 6,
    real: ['d','sh','sk','fl','squ'], silly: ['z', 'v', 'gl', 'thr', 'pr', 'shr'] },
  { id: 'ook', kind: 'rime', fixed: 'ook', sound: 'oo-book', level: 6,
    real: ['b','c','h','l','t','sh','br','cr'], silly: ['z', 'v', 'gl', 'thr', 'fr', 'shr'] },
  { id: 'oon', kind: 'rime', fixed: 'oon', sound: 'oo-moon', level: 6,
    real: ['m','n','s','sp','b','sw','l','g'], silly: ['v', 'gl', 'thr', 'fr', 'pl', 'shr'] },

  /* Level 7 */
  { id: 'one', kind: 'rime', fixed: 'one', sound: 'ph', level: 7,
    real: ['ph','b','c','t','st','dr','al','z','g','cl','sh','thr'], silly: ['v', 'm', 'fl', 'sn', 'gl', 'shr'] },
  { id: 'age', kind: 'rime', fixed: 'age', sound: 'soft-g', level: 7,
    real: ['p','c','r','s','st','w','m'], silly: ['v', 'z', 'th', 'fl', 'gl', 'shr'] },
  { id: 'ice', kind: 'rime', fixed: 'ice', sound: 'soft-c', level: 7,
    real: ['m','n','r','d','tw','sl','pr','sp','v'], silly: ['z', 'th', 'gl', 'shr', 'fr', 'pl'] },
  { id: 'ace', kind: 'rime', fixed: 'ace', sound: 'soft-c', level: 7,
    real: ['f','r','l','p','sp','tr','gr','br','m'], silly: ['v', 'z', 'th', 'shr', 'fr', 'thr'] },
  { id: 'ale', kind: 'rime', fixed: 'ale', sound: 'wh', level: 7,
    real: ['wh','t','p','s','m','sc','st','g','v','sh','k'], silly: ['z', 'thr', 'fr', 'gl', 'pr', 'sn'] },

  /* Level 8 */
  { id: 'aw', kind: 'rime', fixed: 'aw', sound: 'aw', level: 8,
    real: ['s','p','l','j','r','cl','str','dr','th','fl','sl'], silly: ['z', 'gl', 'shr', 'pr', 'sm', 'dw'] },
  { id: 'itch', kind: 'rime', fixed: 'itch', sound: 'tch', level: 8,
    real: ['d','p','w','h','st','sw','tw','gl'], silly: ['z', 'v', 'thr', 'pr', 'fr', 'sm'] },
  { id: 'udge', kind: 'rime', fixed: 'udge', sound: 'dge', level: 8,
    real: ['f','j','b','n','gr','sm','dr','tr'], silly: ['z', 'v', 'gl', 'thr', 'pl', 'shr'] },
  { id: 'air', kind: 'rime', fixed: 'air', sound: 'air', level: 8,
    real: ['ch','h','f','p','st','l','fl'], silly: ['z', 'thr', 'sn', 'pr', 'shr', 'sm'] },
  { id: 'ore', kind: 'rime', fixed: 'ore', sound: 'ore', level: 8,
    real: ['m','b','c','s','st','sh','sn','ch','t','w','p'], silly: ['z', 'v', 'gl', 'thr', 'pl', 'dw'] },
  { id: 'eer', kind: 'rime', fixed: 'eer', sound: 'eer', level: 8,
    real: ['d','p','ch','st','sh','j','l','sn','v'], silly: ['z', 'gl', 'thr', 'pr', 'sm', 'dw'] },
];

/*  ── Sentence Smash phrases ────────────────────────────────────────────────
 *  `text ~sound @level`. Brackets pick the letters to underline when the
 *  spelling turns up more than once — this is where the prototype went wrong,
 *  underlining "in *the* bath" (voiced the, not the unvoiced th it meant) and
 *  "the *whole* wheelbarrow" (whole is /h/, not /wh/).
 *
 *  Phrases the prototype mis-tagged are gone: "tickled" (no th in it), "ate"
 *  (no ee or ea), "juggled" (both g's are hard), "the chef" (chef is /sh/).
 */
export type Slot = 'who' | 'did' | 'what' | 'where';

export const PHRASES: Record<Slot, string> = {
  who: [
    'the shark ~sh @6', 'a sheep ~sh @5', 'a fish ~sh @4', 'a shrimp ~sh @4',
    'the chicken ~ch @4', 'a chimp ~ch @4', 'the [ch]ess champion ~ch @7',
    '[th]eir mother ~th-voiced @6', '[th]at brother ~th-voiced @6', 'this teacher ~th-voiced @6',
    'three [th]in moths ~th-unvoiced @5', 'a thumb ~th-unvoiced @4',
    'the queen ~qu @5', 'a [qu]iet squid ~qu @5', 'the quiz master ~qu @4',
    'the king ~ng @4', 'a si[ng]ing frog ~ng @4', 'a stro[ng] king ~ng @4',
    'the whale ~wh @7', 'a [wh]ite wheel ~wh @7', 'a whiskery cat ~wh @6',
    'an elephant ~ph @4', 'a dolphin ~ph @4', 'my phone ~ph @7',
    'a giant ~soft-g @7', 'a giraffe ~soft-g @6', 'the [g]entle gerbil ~soft-g @6',
    'a mouse in the city ~soft-c @7', 'a [c]ircle of mice ~soft-c @7', 'my pencil ~soft-c @4',
    'the train ~ai @5', 'a snail ~ai @5', 'the sheepdog ~ee @5', 'a seal ~ea @5', 'the teacher ~ea @6',
    'a cook ~oo-book @6', 'a baboon ~oo-moon @6', 'a noisy boy ~oi @6',
    'a clown ~ow-cow @6', 'a br[ow]n owl ~ow-cow @6', 'the farmer ~ar @6',
    'a hawk ~aw @8', 'a fairy ~air @8', 'a big dog ~o @3', 'a f[a]t cat ~a @3',
  ].join(' | '),
  did: [
    'washed ~sh @4', 'squashed ~sh @4', 'splashed ~sh @4', 'pushed ~sh @6',
    'chased ~ch @7', 'munched ~ch @4', 'chopped ~ch @4',
    'bothered ~th-voiced @6', 'gathered ~th-voiced @6',
    'thumped ~th-unvoiced @4', 'thanked ~th-unvoiced @4',
    'quacked at ~qu @4', 'quickly grabbed ~qu @4', 'squeezed ~qu @7',
    'sang to ~ng @4', 'flung ~ng @4', 'stung ~ng @4',
    'whispered to ~wh @6', 'whacked ~wh @4', 'whizzed past ~wh @4',
    '[ph]otographed ~ph @7', 'phoned ~ph @7',
    '[g]ently hugged ~soft-g @7', 'charged at ~soft-g @6',
    'danced with ~soft-c @4', 'raced ~soft-c @7', 'traced ~soft-c @7',
    'painted ~ai @5', 'sailed past ~ai @5', 'cleaned ~ea @5', 'dreamed about ~ea @5',
    'greeted ~ee @5', 'peeked at ~ee @5', 'parked on ~ar @6', 'marched past ~ar @6',
    'zoomed past ~oo-moon @6', 'looked at ~oo-book @6', 'joined ~oi @6', 'pointed at ~oi @6',
    'growled at ~ow-cow @6', 'bowed to ~ow-cow @6', 'shouted at ~ou-loud @6',
    'yawned at ~aw @8', 'crawled to ~aw @8', 'drew ~ew-drew @8', 'frightened ~igh @5',
    'sat on ~a @3', 'ran to ~a @3',
  ].join(' | '),
  what: [
    'a [sh]iny shell ~sh @7', 'some fish ~sh @4', 'a shoe ~sh @5',
    'a [ch]eese chip ~ch @5', 'a bun[ch] of chips ~ch @4',
    'the o[th]er feather ~th-voiced @6', 'a [th]ick thorn ~th-unvoiced @6', '[th]ree teeth ~th-unvoiced @5',
    'a s[qu]eaky quilt ~qu @7', 'the quiz ~qu @4',
    'a lo[ng] string ~ng @4', 'a swi[ng]ing ring ~ng @4',
    'a whisker ~wh @6', 'the whole [wh]eelbarrow ~wh @5',
    'a photo ~ph @7', 'the alphabet ~ph @4',
    'a hu[g]e orange ~soft-g @7', 'a ma[g]ic gem ~soft-g @4',
    'a sli[c]e of ice ~soft-c @7', 'a pen[c]il case ~soft-c @7',
    'a rusty chain ~ai @7', 'a paint tray ~ai @5',
    'some green peas ~ee @5', 'three sh[ee]p ~ee @5', 'a leaf ~ea @5',
    'a d[ar]k barn ~ar @6', 'a w[oo]den spoon ~oo-book @6', 'a big balloon ~oo-moon @6',
    'a coin ~oi @6', 'some n[oi]sy toys ~oi @6', 'a br[ow]n cow ~ow-cow @6', 'a flower ~ow-cow @6',
    'a straw ~aw @8', 'a giant claw ~aw @8', 'a chair ~air @8', 'some hair ~air @8',
    'a bridge ~dge @8', 'some fudge ~dge @8', 'a watch ~tch @8', 'a patch ~tch @8',
    'a red hat ~e @3', 'a big bug ~u @3',
  ].join(' | '),
  where: [
    'in the shed ~sh @4', 'on a ship ~sh @4', 'in the [ch]urch ~ch @6', 'on a chair ~ch @8',
    'with [th]em ~th-voiced @4', 'near [th]eir mother ~th-voiced @6',
    'in the ba[th] ~th-unvoiced @4', 'on a [th]in path ~th-unvoiced @4',
    'in the square ~qu @8', 'at the quiz ~qu @4',
    'while si[ng]ing ~ng @4', 'in the morning ~ng @6',
    'in a whirlwind ~wh @6', 'when nobody looked ~wh @7',
    'in the phone box ~ph @7', 'in a cage ~soft-g @7', 'on the brid[g]e ~soft-g @8',
    'in the city ~soft-c @7', 'in a [c]ircle ~soft-c @6',
    'on the train ~ai @5', 'every day ~ay @5', 'at the beach ~ea @5', 'by the tree ~ee @5',
    'in the park ~ar @6', 'on a farm ~ar @6', 'in the storm ~or @6', 'by the shore ~ore @8',
    'in the moonlight ~oo-moon @6', 'in a book ~oo-book @6', 'in the soil ~oi @6',
    'in the town ~ow-cow @6', 'on a cloud ~ou-loud @6', 'at dawn ~aw @8', 'at night ~igh @5',
    'in the sun ~u @3', 'on a l[o]g ~o @3',
  ].join(' | '),
};

/*  Tricky words — the ones he cannot sound out yet.
 *
 *  Every other list in this file is decodable: work through the letters and
 *  the word comes out. These do not, or not yet, so they are learned on sight.
 *
 *  The eight levels are the school's own sight word list (Decodable Readers
 *  Australia, the same eight levels as LEVELS above), word for word. They come
 *  in two kinds:
 *
 *  Words that never play fair. "said" should rhyme with paid, "was" with gas.
 *  Brackets mark the part that misbehaves — s[ai]d, w[a]s, c[oul]d — and the
 *  game lights that part up once he has found the word, so he learns which bit
 *  to distrust rather than just that the whole word is odd. The marks follow
 *  an Australian voice: l[a]st and b[a]ll, because that a is not the a in ant.
 *
 *  Words that are only early. "went" is on the level 2 list and w is taught
 *  at level 3, so for a term he needs it by sight; after that he can read it.
 *  These have no brackets, since nothing about them lies. The content test
 *  holds them to that: an unbracketed word must contain a sound that is not
 *  taught before its level, or it is a word he could already sound out and
 *  has no business being memorised.
 *
 *  "More" is not from the school. It is the common irregular words the school
 *  list leaves out, kept for when he has the rest.  */
export interface SightSetSpec {
  /** what the parent sees on the chip */
  name: string;
  /** the level the school teaches these at; null for a set that is not the school's */
  level: Level | null;
  words: string;
}

export const SIGHT_WORDS: SightSetSpec[] = [
  { name: 'Level 1', level: 1, words: '[a] | th[e] | on | and | n[o] | i[s] | m[e] | sh[e] | with | had | a[s] | ha[s] | [of] | hi[s] | lots | int[o] | [I] | t[o]' },
  { name: 'Level 2', level: 2, words: 'd[o] | for | g[o] | h[e] | her | w[a]s | ont[o] | off | y[ou] | yes | from | went | that | this | wh[a]t' },
  { name: 'Level 3', level: 3, words: 'b[e] | m[y] | p[u]t | when | then | or | them | th[ey] | [a]re | h[a]ve | y[our] | too | w[a]nts | w[e] | s[o]' },
  { name: 'Level 4', level: 4, words: 'how | [a]ll | [wh]o | d[oe]s | th[ei]r | h[ere] | th[ere] | [o]ne | g[oe]s | m[o]st | like | d[o]ing | s[o]me | l[i]ve' },
  { name: 'Level 5', level: 5, words: 'b[y] | say | [ok] | w[e]re | out | [oh] | these | m[a]ny | b[e]ing | [o]ther | g[o]ing | wh[ere] | herself | p[eo]ple' },
  { name: 'Level 6', level: 6, words: 'c[o]me | make | g[i]ve | use | [a]ls[o] | [a]g[o] | c[oul]d | our | [a]ny | wh[y] | [a]bout | c[a]ll | [o]nly | more | t[o]day | sh[oul]d | s[ai]d | [Mr]' },
  { name: 'Level 7', level: 7, words: 'und[o] | w[oul]d | [k]now | c[a]lled | [a]lways | c[o]ming | bec[o]me | [a]nything' },
  { name: 'Level 8', level: 8, words: '[Mrs] | b[a]ll | b[a]lls | w[or]k | w[or]d | l[a]st | l[o]ve | f[u]ll | p[u]ll | y[our]self | t[w]o | [o]nce | an[o]ther | t[o]gether | s[o]me[o]ne | years | s[ch]ools | w[ea]ther | s[o]mething' },
  { name: 'More', level: null, words: 'ag[ai]n | bec[au]se | b[ee]n | d[o]ne | [eye] | f[a]ther | fr[ie]nd | m[o]ther | m[o]ve | p[u]sh | s[ch]ool | [s]ure | w[a]ter | [w]rite' },
];

/*  Commentary — the lines for Be the Commentator.
 *
 *  Read aloud like a football commentator, so the job is expression, not
 *  decoding: every word here is one he can already read at the line's level,
 *  from the word lists or the school's sight words. The content test checks
 *  that, and checks the @level is exactly the highest level of any word in
 *  the line, so a line never turns up before he can read it.
 *
 *  The last mark tells him how to say it — ! excited, ? asking, . calm — and
 *  a / is where to take a breath: the game draws a scoop under each phrase
 *  so he reads it in chunks, not word by word. {us} and {them} are the teams,
 *  his and the other side's.  */
export const COMMENTARY: string[] = [
  'It is in! @1', 'Is it in? @1',
  'Kick it in! @2', 'Get up and go! @2', 'Up, up / and in! @2', 'Is that in? @2',
  'Can he get it? @2', 'Can he do it? / Yes! / He can! @2', 'Did it go in? @2',
  'She did it! @2', 'Can she stop it? @2', 'Pass it, / pass it! @2',
  'What a kick / from {us}! @2', 'Run, run, run! @2', 'Go, go, go! @2',
  'Pass it back! @3', '{us} win the cup! @3', 'It is a win / for {us}. @3',
  'He is fast, / so fast! @3', 'We win! @3', 'Can {them} / get it back? @3',
  'It is a big kick / from the back. @3',
  'The fans sing! @4', 'What a shot! @4', 'Top shot / from {us}! @4', 'Is it a shot / or a pass? @4',
  'Oh no, / it is not in. @5', 'What a goal! @5', 'Is it a goal? @5', 'That is a goal! @5',
  'What a day / for {us}! @5', 'Wait, / wait, / GOAL! @5', 'The fans wait for a goal. @5',
  'Is this / the best goal / of the day? @5',
  'It is up to the keeper now. @6', 'One more kick / to win it! @6', 'Look at him go! @6',
  'Shoot! / Shoot! @6', 'Can the keeper / stop it? @6', '{them} will not stop now. @6',
  'What a save! @7', 'It hit the post! @7', 'The crowd goes wild! @7', 'Time is up. @7',
  'Not in, / not this time. @7', 'What a save / from the keeper! @7',
  'The ball is in the net! @8',
];

/*  Read and Point — little stories to read together and point out the sight
 *  words in, the way his teacher suggests with a picture book.
 *
 *  Title | the story @level. Every word, the title's too, is one he can read
 *  at the story's level, from the word lists or the school's sight words, and
 *  the level is exactly the highest level of any word in it: the content
 *  test checks both, as it does for the commentary. Each story says a few
 *  sight words more than once, so there is something to hunt for.  */
export const STORIES: string[] = [
  'Ants | The ants sat / in a tin. A tin of ants! The ants had / lots of sap. The ants nip / and the ants snap. Is it / a tin of pins? No, / it is a tin of ants! @1',
  'I Spin | I spin / and I spin. I spin / as the ants spin. I tip, / and I sit. I sit / on the ants! No! The ants nip me. @1',
  'The Big Kick | The kid can run. He can kick. He did a big kick, / and it went / up, up, up! It went / in the net. Yes! The kid / is top dog. @2',
  'The Duck | A duck sat / on a rock / in the pond. A dog went / to the pond. The dog / can not get the duck. The duck went up! What a sad dog. The dog sat / in the mud. @2',
  'The Fox and the Frog | A fox and a frog / sat on a log. The frog can jump / and hop. The fox can run fast. They are off! Then the frog / fell in the pond! The fox / will help him. He got the frog / back on the log. @3',
  'My Big Box | I have a big box. What is in the box? A hat, / a bat / and a bell. I put the hat on. I hit the bell / with the bat. It is fun! Then I put them back / in the box. @3',
  'Lunch at the Shop | We went to the shop / for lunch. I had some fish. Which fish / do you like? I like / the thick one. There is a shell / in my dish! It was so much fun. @4',
  'The Long Shot | Who has it? He has it! He can run / so fast. He is at the box. A long shot, / and it is in! What a shot! I wish / I had a shot like that. @4',
  'The Goal | Today / is a big day. We play / at three. The rain / is on the street. Can we play / in the rain? Yes! I get it / in the goal. What a goal! The team play / in the rain / all day. @5',
  'The Night Train | At night / we go on a train. The train is long. We sit / by the window. I can not sleep. I have a dream / of a boat / on the sea. Then the train / is at the end. We are here! @5',
  'Football at the Park | My brother and I / went to the park. We took a football. My brother said, / "You start." I took / a big kick. The football / went up and down. Then a dog / took it! We had to look / all round the park / for it. @6',
  'The Storm | It was a dark night. There was / a big storm. The wind was loud. The rain / was on the roof. Mother said, / "Come and sit by me." We sat / and read a book. In the morning / the sun was out. @6',
  'The Bike Race | I have a white bike. Today / is the bike race. Five of us / line up / at the gate. Go! I ride / as fast as I can. I ride / up the hill / and down the side. I would like / to win. I come home / with a prize! @7',
  'The Kite | My father and I / have a kite. It is red and white. We go to the hill / on a windy day. The kite flies / up, up, up. It is so high! Then the kite / fell in a tree. Father got it down / with a long stick. What a funny day! @7',
  'The Big Match | Once a week / we have a big match. My friend and I / play for the school team. Before the match, / we catch the ball / and kick the ball. I got a goal. Then I got another! My friend / got one too. We love football. @8',
  'Draw with Me | I love to draw. I draw a bear / and a chair. I draw my friend / with long hair. Then I draw a hare. I saw a hare / at the farm. Mother said, / "That is good work!" I will draw again soon. @8',
];

/*  Flash Phrases — a phrase shows for a moment, and he picks the one he read.
 *
 *  Reading faster is reading a phrase at a glance rather than a word at a
 *  time. Each phrase is two to six words, every one he can read at its
 *  @level, and the level is exactly the highest level of any word in it, as
 *  for the stories: the content test checks both, and that every phrase has
 *  lookalikes to stand beside it (one word changed by one letter).  */
export const FLASH_PHRASES: string[] = [
  'a tin @1', 'sit in it @1', 'a tin pan @1', 'in a tin @1', 'a pan and a tin @1', 'lots of pins @1',
  'I tip it in @1', 'the ants nip me @1', 'a pan of ants @1', 'she sat on a pin @1',
  'a big dog @2', 'a red cup @2', 'up on top @2', 'the sad cat @2', 'he can run @2', 'kick the rock @2',
  'you can kick it @2', 'a pig in the mud @2', 'a sock and a cap @2', 'the dog got the sock @2',
  'big hug @3', 'a black hat @3', 'my big box @3', 'we will win @3', 'the fox can jump @3', 'jump on the log @3',
  'the van is fast @3', 'a frog on a log @3', 'they are in the hut @3',
  'a long song @4', 'ring the bell @4', 'a thick shell @4', 'I think so @4', 'the king can sing @4',
  'here is the ship @4', 'such a rich king @4', 'a fish in a dish @4',
  'at night @5', 'by the train @5', 'a long tail @5', 'we play all day @5', 'a sail in the rain @5',
  'play in the rain @5', 'the train is long @5', 'a nail in the wall @5', 'a light at night @5',
  'shout out loud @6', 'a loud shout @6', 'the brown cow @6', 'round and round @6', 'come to my house @6',
  'my mother and father @6', 'a brown owl in the town @6', 'the boy and his toy @6',
  'ride home @7', 'save the game @7', 'ride a bike @7', 'a big cake @7', 'close the gate @7',
  'a huge cake @7', 'I know that game @7', 'the snake can smile @7',
  'a fair share @8', 'a hairy bear @8', 'fair and square @8', 'care and share @8', 'a cup of water @6', 'draw a bear @8',
  'we drew a hare @8', 'a chair and a bear @8', 'the bear saw the deer @8',
  'a blue key @9', 'a true clue @9', 'eight blue toes @9', 'the hockey field @9', 'a thread of blue @9',
  'the chief has a clue @9', 'glue the feather on @9', 'a feather in the field @9', 'the jockey has a whip @9',
  'knit a glove @10', 'wash your thumbs @10', 'a swan and a lamb @10', 'a wren on a limb @10', 'a wasp in the gym @10',
  'a wasp on my knee @10', 'a knot in the rope @10', 'my son is at school @10', 'a lamb in the meadow @10',
  'the knight wrote a note @10',
];

/*  Word Parts — endings and fronts.
 *
 *  Words he can already read, that take an ending. The endings are never
 *  written out here: src/content/word-parts.ts puts them on by the spelling
 *  rules (hop → hopping, smile → smiling, cry → cried), which are what the
 *  game teaches, and the content test checks every word they make against
 *  the dictionary, and what -ed says at the end against how it is said.
 *  No word that changes inside instead (run → ran, swim → swam).
 */
export const DOING_WORDS =
  'jump | kick | help | fish | pack | cook | push | wish | mix | fix | crash | splash | ' +
  'play | yell | rain | snow | clean | land | rest | paint | shout | float | count | wait | ' +
  'hop | stop | skip | jog | hug | tap | nap | chop | shop | trip | wag | mop | zip | ' +
  'smile | race | joke | share | care | name | cry | try | dry | spy';
/*  Match Report — the doing words that break the -ed rule.
 *
 *  Each is "now then @level": the word, what it becomes for yesterday, and
 *  the level both can be read at, the harder of the two. The content test
 *  checks the level is never lower than their spellings allow (came cannot
 *  be level 2: a_e is taught at 7). They come in families that change the
 *  same way, so they are learnt as patterns; "own" is the ones with no
 *  family, each a change of its own. Left out: catch, think, bring and
 *  fight, whose augh and ough are not taught here.
 */
export const PAST_TENSES: string[] = [
  'i to a: sit sat @1 | swim swam @3 | drink drank @2 | sink sank @2 | sing sang @4 | ring rang @4 | give gave @7',
  'i to u: dig dug @2 | stick stuck @2 | spin spun @2 | swing swung @4 | sting stung @4',
  'no change: cut cut @2 | hit hit @3 | put put @3 | let let @3 | shut shut @4 | hurt hurt @6',
  'ee to e: keep kept @5 | sleep slept @5 | meet met @5 | feed fed @5 | feel felt @5 | sweep swept @5',
  'i to o: ride rode @7 | drive drove @7 | write wrote @10',
  'to ew: grow grew @8 | throw threw @8 | blow blew @8 | fly flew @8 | draw drew @8 | know knew @8',
  'own: go went @2 | do did @2 | get got @2 | run ran @2 | have had @3 | say said @6 | shoot shot @6 | ' +
    'come came @7 | make made @7 | take took @7 | eat ate @7 | find found @7 | tell told @7 | ' +
    'hold held @7 | see saw @8 | fall fell @8 | win won @10',
];

/*  The rule put on a rule-breaker usually makes a word that is not one
 *  (runned, goed): the mistake a child makes, offered and crossed out. A few
 *  make a real word, and those are never offered as a mistake, since they
 *  are not one (see, seed). Others are in the dictionary only as old or
 *  dialect words (digged, in old Bibles): for him they are the mistake. The
 *  content test checks every one against the dictionary, both lists included.
 */
export const PAST_TENSE_REAL_TRAPS = ['seed', 'singed', 'ringed', 'putted', 'flied'];
export const PAST_TENSE_OLD_TRAPS = ['digged', 'sticked', 'letted', 'sayed', 'gived', 'winned', 'blowed', 'swinged', 'stinged'];

/*  The match report he puts right: each sentence written right, the word
 *  that breaks the rule in braces. The game swaps it for the mistake a
 *  child makes (we goed), and he finds it. A sentence is read at the level
 *  of its hardest word, the doing word's own level included.
 */
export const MATCH_REPORT_SENTENCES: string[] = [
  'I {sat} on the mat.', 'He {ran} to the net.', 'She {did} a big kick.', 'He {spun} the top.',
  'We {got} the cup.', 'She {hit} the net.', 'We {dug} in the mud.', 'I {swam} in the pond.',
  'He {cut} the log.', 'The bus got {stuck} in the mud.', 'We {went} up the hill.', 'I {had} a red cap.',
  'I {drank} my milk.', 'I {let} him in.', 'A bee {stung} me.', 'The ship {sank}.', 'She {shut} the shed.',
  'We {slept} in a tent.', 'He {kept} the cup.', 'We {met} at the pond.', 'I {fed} the cat.', 'I {felt} sick.',
  'We {swept} the shed.', 'He {shot} at the goal.', 'He {said} yes.', 'He {hurt} his leg.',
  'We {came} home late.', 'He {made} a cake.', 'She {rode} her bike.', 'I {ate} my lunch.', 'She {gave} me the cup.',
  'I {took} my kit.', 'He {drove} the bus.', 'I {found} my cap.', 'I {held} the cup.', 'He {told} us to run.',
  'I {swung} on the rope.', 'The cap {blew} off.', 'I {grew} big.', 'He {drew} a dog.', 'She {fell} in the mud.', 'He {threw} the ball.',
  'I {knew} it!', 'We {won} the game.', 'She {wrote} it.',
];

export const DESCRIBING_WORDS =
  'fast | long | short | cold | quick | dark | loud | high | kind | deep | slow | ' +
  'big | hot | wet | sad | thin | flat | late | wide | cute | ' +
  'happy | funny | silly | lucky | sunny | windy';

/*  A front or an ending that changes what a word means, and what it means
 *  then: "un+happy = not happy". The word is put together by the same rules
 *  (run+er is runner), and the meaning is written in words he can read. */
export const WORD_MEANINGS: string[] = [
  'care+ful = full of care', 'play+ful = full of play', 'joy+ful = full of joy', 'cheer+ful = full of cheer',
  'care+less = with no care', 'help+less = with no help', 'home+less = with no home', 'end+less = with no end', 'use+less = with no use',
  'slow+ly = in a slow way', 'quick+ly = in a quick way', 'sad+ly = in a sad way', 'kind+ly = in a kind way', 'loud+ly = in a loud way',
  'play+er = someone who plays', 'help+er = someone who helps', 'farm+er = someone who farms', 'paint+er = someone who paints',
  'run+er = someone who runs', 'swim+er = someone who swims', 'shop+er = someone who shops',
  'un+happy = not happy', 'un+kind = not kind', 'un+fair = not fair', 'un+lucky = not lucky', 'un+zip = open the zip',
  'dis+like = not like',
  're+play = play it again', 're+paint = paint it again', 're+heat = heat it again', 're+start = start it again',
  're+count = count it again', 're+read = read it again',
  'mis+count = count it and not get it right', 'mis+read = read it and not get it right',
  'pre+heat = heat it before', 'pre+pay = pay before', 'pre+view = look at it before', 'pre+school = the school before big school',
];

/*  Coach Says — read an instruction, then do it.
 *
 *  The first game that checks he understood a sentence, not only that he
 *  could say it: "Put the frog in the box." Every thing and place is a real
 *  word from the lists above, drawn with that word's own picture and offered
 *  only once he can read it. The pictures carry no words, so the only way to
 *  know which to tap is to read the coach's instruction.
 *
 *  The instructions follow the commentary's rule: every word in them he can
 *  read at their @level, and the content test checks it. {a}, {b} and {c} are
 *  the things, {in} is in or on, as each place says.  */
export const COACH_THINGS: string =
  'dog | duck | pig | cat | cup | cap | sock | egg | bat | crab | hat | hen | fox | frog | gift | drum | bell | ' +
  'fish | chick | squid | shell | king | sheep | snail | bee | goat | cow | owl | mouse | shark | ' +
  'whale | snake | kite | bike | cake | tiger | zebra | spider | bear | deer';

/* Treasure Map's things: what can be drawn on the island, each with its
   picture in the word lists (src/content/treasure.ts has them in Portuguese) */
export const MAP_THINGS: string =
  'hut | tent | tree | rock | hill | log | flag | boat | ship | crab | shell | duck | nest | bench | swing';
/* Animals of the World: each animal's name and picture. Where each one
   lives, and a true thing about it, are in src/content/animals.ts */
export const WORLD_ANIMALS: string =
  'kangaroo 🦘 | koala 🐨 | panda 🐼 | tiger 🐯 | orangutan 🦧 | zebra 🦓 | giraffe 🦒 | hippo 🦛 | ' +
  'gorilla 🦍 | lion 🦁 | camel 🐫 | elephant 🐘 | llama 🦙 | sloth 🦥 | raccoon 🦝 | bison 🦬 | ' +
  'polar bear 🐻‍❄️ | penguin 🐧 | hedgehog 🦔 | crocodile 🐊 | whale 🐋 | dolphin 🐬 | shark 🦈 | octopus 🐙';

export const COACH_PLACES: string =
  'in box | in bag | in bin | in net | in nest | on bed | on log | in van | in truck | on ship | ' +
  'in hut | in bath | on bench | in boat | in tree | in house | in car';

export const COACH_SAYS: Record<string, string> = {
  tap: 'Tap the {a}. @1',
  both: 'Tap the {a} and the {b}. @1',
  big: 'Tap the big {a}. @2',
  put: 'Put the {a} {in} the {b}. @3',
  then: 'Tap the {a}, then tap the {b}. @3',
  notBig: 'Tap the {a} that is not big. @2',
  putBoth: 'Put the {a} and the {b} {in} the {c}. @3',
  putThen: 'Put the {a} {in} the {b}, then tap the {c}. @3',
};

/*  Big Words — two syllables, read a part at a time.
 *
 *  After one-syllable words comes chunking: sun·set, rab·bit, rain·bow. Each
 *  word is written with a - where it splits, and a picture where there is a
 *  clear one. The content test works out each word's level from the
 *  spellings in its parts (no @level to keep in step by hand), checks every
 *  part is one syllable that cuts cleanly into sounds he knows, and that the
 *  whole is a real word. Only closed syllables and vowel teams: an open one
 *  like ro·bot says its vowel long, which the cut cannot see.  */
export const BIG_WORDS: string = [
  'sun-set 🌅', 'pic-nic 🧺', 'mag-net 🧲', 'kit-ten 🐱', 'ten-nis 🎾', 'cac-tus 🌵', 'in-sect 🐛',
  'rock-et 🚀', 'tick-et 🎟️', 'mit-ten 🧤', 'den-tist', 'up-set',
  'rab-bit 🐇', 'hot-dog 🌭', 'lap-top 💻', 'pump-kin 🎃', 'pad-lock 🔒', 'lip-stick 💄', 'jack-et 🧥',
  'hel-met ⛑️', 'buck-et 🪣', 'cob-web 🕸️', 'zig-zag', 'lem-on 🍋', 'mel-on 🍈', 'drag-on 🐉', 'cam-el 🐫',
  'drum-stick 🍗', 'nap-kin',
  'sand-wich 🥪', 'chick-en 🐔', 'bath-tub 🛁', 'chip-munk 🐿️', 'pud-ding 🍮', 'rub-bish 🗑️',
  'rain-bow 🌈', 'tea-pot 🫖', 'snow-man ⛄', 'pea-nut 🥜', 'sail-boat ⛵', 'rail-way 🚆', 'sea-weed',
  'pea-cock 🦚', 'oat-meal 🥣', 'week-end',
  'pop-corn 🍿', 'tooth-brush 🪥', 'cow-boy 🤠', 'thun-der ⛈️', 'ham-ster 🐹', 'lob-ster 🦞',
  'mon-ster 👾', 'mush-room 🍄', 'farm-er', 'win-ter', 'sum-mer',
  'see-saw 🛝', 'match-box', 'ketch-up',
].join(' | ');

/*  Word Search — the themed lists, beside his tricky words and this week's
 *  sounds (which the game takes from the lists above).
 *
 *  One word each, letters only, so it can be hidden in a grid. A name keeps
 *  its capital here (Brazil) and is hidden in lower case like every other
 *  word. Every word has a picture or a flag, because most of these he cannot
 *  sound out yet: the picture tells him what he is looking for, and tapping
 *  the word in the list says it. The content test checks each common word
 *  against the dictionary, every word against the blocklist, and that each
 *  fits the biggest grid.  */
export interface SearchListSpec {
  /** stable id, used in saved settings */
  id: string;
  /** what the chip shows */
  name: string;
  picture: string;
  words: string;
}

export const SEARCH_LISTS: SearchListSpec[] = [
  { id: 'countries', name: 'Countries', picture: '🌏', words:
    'Australia 🇦🇺 | Brazil 🇧🇷 | Japan 🇯🇵 | China 🇨🇳 | India 🇮🇳 | France 🇫🇷 | Spain 🇪🇸 | Italy 🇮🇹 | ' +
    'Germany 🇩🇪 | England 🏴󠁧󠁢󠁥󠁮󠁧󠁿 | Canada 🇨🇦 | Mexico 🇲🇽 | Egypt 🇪🇬 | Kenya 🇰🇪 | Fiji 🇫🇯 | Peru 🇵🇪 | ' +
    'Chile 🇨🇱 | Greece 🇬🇷 | Ireland 🇮🇪 | Portugal 🇵🇹 | Argentina 🇦🇷 | Norway 🇳🇴 | Nepal 🇳🇵 | Samoa 🇼🇸' },
  { id: 'cities', name: 'Cities', picture: '🏙️', words:
    'Sydney 🇦🇺 | Melbourne 🇦🇺 | Brisbane 🇦🇺 | Perth 🇦🇺 | Adelaide 🇦🇺 | Darwin 🇦🇺 | Hobart 🇦🇺 | ' +
    'Canberra 🇦🇺 | Newcastle 🇦🇺 | Auckland 🇳🇿 | London 🇬🇧 | Paris 🇫🇷 | Tokyo 🇯🇵 | Rome 🇮🇹 | Madrid 🇪🇸 | ' +
    'Lisbon 🇵🇹 | Berlin 🇩🇪 | Cairo 🇪🇬 | Rio 🇧🇷 | Lima 🇵🇪 | Delhi 🇮🇳 | Beijing 🇨🇳 | Toronto 🇨🇦' },
  { id: 'space', name: 'Space', picture: '🪐', words:
    'Mercury ⚪ | Venus 🟡 | Earth 🌍 | Mars 🔴 | Jupiter 🟠 | Saturn 🪐 | Uranus 🟢 | Neptune 🔵 | ' +
    'sun ☀️ | moon 🌙 | star ⭐ | comet ☄️ | rocket 🚀 | planet 🪐 | alien 👽 | astronaut 👩‍🚀' },
  { id: 'animals', name: 'Animals', picture: '🦘', words:
    'kangaroo 🦘 | koala 🐨 | crocodile 🐊 | shark 🦈 | dolphin 🐬 | turtle 🐢 | penguin 🐧 | parrot 🦜 | ' +
    'lizard 🦎 | snake 🐍 | spider 🕷️ | whale 🐋 | tiger 🐯 | lion 🦁 | zebra 🦓 | monkey 🐒 | rabbit 🐇 | ' +
    'horse 🐴 | elephant 🐘 | giraffe 🦒 | octopus 🐙 | camel 🐫 | frog 🐸 | owl 🦉' },
  { id: 'colours', name: 'Colours', picture: '🎨', words:
    'red ❤️ | orange 🧡 | yellow 💛 | green 💚 | blue 💙 | purple 💜 | pink 🩷 | brown 🤎 | black 🖤 | ' +
    'white 🤍 | grey 🩶' },
  { id: 'football', name: 'Football', picture: '⚽', words:
    'goal 🥅 | ball ⚽ | kick 🦵 | boots 👟 | gloves 🧤 | pitch 🏟️ | flag 🚩 | card 🟨 | cup 🏆 | ' +
    'medal 🏅 | shirt 👕 | fans 📣 | coach 📋 | team 👥 | score 🔢 | header 🙆 | save 🧤' },
  { id: 'bjj', name: 'Jiu-jitsu', picture: '🥋', words:
    'belt 🥋 | mat 🤼 | bow 🙇 | grip ✊ | guard 🛡️ | sweep 🧹 | mount 🐎 | takedown 🤼 | tap 👋 | ' +
    'medal 🏅 | points 🔢 | coach 📋 | kimono 🥋 | gym 🏋️' },
];

/*  Rhyme Time.
 *
 *  The word families above are rhyming sets already: every word built in
 *  one rhymes with every other, and the game takes the ones in his reading
 *  lists. RHYMES_ALIKE names the families that rhyme with each other though
 *  spelt differently (tail, whale; saw, more, the r being silent in
 *  Australia). They are never offered as a word that does not rhyme, and
 *  they give pairs for "rhymes spelt differently". The content test finds
 *  every such pair with an Australian accent, and fails until it is listed.
 *
 *  RHYME_TWINS are more rhymes spelt differently, each with a word after the
 *  | that looks like one of them and does not rhyme: "kite night | kit".
 *
 *  RHYME_CHANTS are lines with the last word missing ({mat}), the word it
 *  rhymes with marked earlier in the line ([cat]), and two words after the |
 *  that would fit but do not rhyme. Each is read at the level of its
 *  hardest word.
 */
export const RHYMES_ALIKE: string[] = ['ail ale', 'aw ore'];

/*  Family words left out of the rhymes, because they are also said another
 *  way that does not rhyme: "when" as "win", "that" as a quick "thut". */
export const RHYME_LEFT_OUT: string[] = ['when', 'that'];

export const RHYME_TWINS: string[] = [
  'kite night | kit', 'bee sea | bed', 'boat note | bat', 'pie sky | pig', 'day they | dog',
  'toe snow | ten', 'feet meat | fun', 'blue flew | bus',
];

export const RHYME_CHANTS: string[] = [
  'The [cat] sat on the {mat}. | rug bed',
  'The big [pig] can {dig}. | run hop',
  '[Run], run, in the {sun}! | mud box',
  'The [dog] sat on a {log}. | mat rug',
  'The red [hen] is in the {den}. | box van',
  'The [ship] can {tip}. | rock go',
  'I [went] to the {tent}. | shop van',
  'The [king] can {sing}. | run hop',
  '[Kick] it, kick it, {quick}! | fast now',
  'Sing a [song] all day {long}. | now too',
  'Pick up the [brick] and give it a {kick}. | push hug',
  'The [goat] is in the {boat}. | van shed',
  'A [bee] is in the {tree}. | box van',
  '[Play], play, play all {day}! | night now',
  'In the [train], out in the {rain}. | sun snow',
  'The [light] is so {bright}. | big red',
  'The [spoon] is on the {moon}. | mat box',
  '[Look], look, a {book}! | box toy',
  'Up and [down], all over {town}. | park shop',
  'The [shark] is in the {dark}. | sea pool',
  'Run the [race], look at my {face}. | hat feet',
  'The [whale] has a big {tail}. | leg nose',
  'Kick the [ball] at the {wall}. | net goal',
  'I [saw] a cat with a big {paw}. | leg tail',
  'There is [hair] on the {chair}. | mat bed',
  'I can [catch] at the {match}. | park pool',
  'One goal [more], what a {score}! | game kick',
];

/*  Words that sound exactly like another word in these lists, the sight
 *  words included, said with an Australian accent. A game that says a word
 *  and asks him to find it written can never offer both halves of a pair:
 *  "pair" called, with pair and pear in the goal, has no right answer, and
 *  nor has "there" on a Bingo card with their.
 *
 *  The content test works these out from a pronouncing dictionary, with the
 *  r after a vowel left silent the way it is here (so saw and sore would be
 *  a pair), and names any pair that is missing. Add words freely; it will say
 *  if one of them needs a line here.  */
export const SOUNDS_ALIKE: string[] = [
  'bare bear', 'be bee', 'blew blue', 'dew due', 'hair hare', 'hew hue', 'knew new',
  'knight night', 'knot not', 'pair pear', 'plain plane', 'read red', 'son sun',
  'stair stare', 'wait weight', 'way weigh', 'wear where', 'which witch',
  /* with the sight words */
  'bin been', 'dew do', 'due do', 'he here', 'i eye', 'no know', 'one won', 'right write',
  'their there', 'to too two', 'wood would',
];

/*  Words never to show a six-year-old, whatever a word list says about them.
 *  Checked against every real word, silly word, family build and phrase. */
export const BLOCKLIST: string[] = [
  'ass', 'arse', 'bum', 'butt', 'crap', 'damn', 'dick', 'fart', 'gut', 'hell',
  'poo', 'pee', 'wee', 'piss', 'shag', 'slut', 'tit', 'turd', 'willy',
  'coon', 'fag', 'gyp', 'jap', 'paki', 'spic', 'wog', 'yid',
  /* not 'shot': in this app it is a shot at goal */
  'kill', 'die', 'dead', 'death', 'gun', 'stab', 'blood',
  'drug', 'beer', 'wine', 'gin', 'rum', 'sex', 'nude', 'rape',
  /* never in a word list, but a grid of letters can spell them by chance:
     Word Search checks every line of every grid, both ways */
  'shit', 'fuck', 'cunt', 'cum', 'tits', 'porn', 'anus', 'bitch', 'boob', 'twat', 'wank',
  'prick', 'pussy', 'penis', 'nazi', 'hate',
];

/*  Fine inside a word he reads (pea·cock in Big Words), but not to be spelt
 *  on its own by the random letters of a Word Search grid.  */
export const NOT_BY_CHANCE: string[] = ['cock'];

/*  Words never sounded out with the recorded sounds, because a letter in them
 *  does not make its usual sound: a silent letter (knight, thumb), a after w
 *  (wall), ch said as k (school), n said as ng before k (think), an s said as
 *  z (pins), a g that stays hard before i (girl). They are still said whole.
 *  The content test names any word that needs adding here: it sounds every
 *  word out and checks it against the dictionary.
 */
export const NOT_SOUNDED_OUT: string[] = [
  /* a silent letter */ 'thumb', 'knight', 'knew', 'climb',
  /* a after w */ 'wall', 'squash',
  /* ch as k, n as ng, gh as f */ 'school', 'think', 'yank', 'rough', 'tough',
  /* g hard before i, against the c and g rule */ 'girl',
  /* s as z */ 'pins', 'tins', 'fans', 'jugs', 'peas', 'flies', 'tries', 'spies', 'skies',
  'blues', 'toes', 'weighs', 'knees', 'cries', 'clues', 'goes', 'crumbs',
  /* two vowel sounds in one spelling */ 'quiet',
];

/*  Punctuation Ref — he is the referee, and the sentences break the rules.
 *
 *  Every word is one he can read (the content test checks), apart from the
 *  names, which are short and spelt as they sound. A sentence is written
 *  here correctly, with its capitals and its mark at the end; the game takes
 *  the mistake out of it, so each question has exactly one right answer:
 *  one word without its capital, the mark at the end missing, or the comma
 *  in a list. Calm sentences end with a full stop, questions with a question
 *  mark, and only shouts and surprises with an exclamation mark.  */
export const PUNCTUATION_NAMES: string[] = ['Sam', 'Tom', 'Ben', 'Max', 'Meg', 'Kim', 'Jack', 'Ted', 'Dan', 'Pat'];

export const PUNCTUATION_SENTENCES: string[] = [
  /* telling: a full stop */
  'The dog is in the mud.', 'It is a hot day.', 'Sam has a red hat.', 'We play on Monday.', 'Tom can run fast.',
  'The fish swim in the pond.', 'I have a big box.', 'The bus is late.', 'Meg got a kite.', 'The sun is hot.',
  'Ben and I play in the park.', 'The frog sat on a log.', 'The hen is in the shed.', 'Max and Kim got the cake.',
  'I kick the ball to Jack.', 'Dan has a bike.',
  /* asking: a question mark */
  'Can you kick the ball?', 'Where is my hat?', 'Did we win the match?', 'Will you come with me?', 'Is it hot?',
  'Can Max play?', 'Where is the bus?', 'Did Ted get a goal?', 'Is the cake for me?', 'Can I have a hot dog?',
  'Where did the ball go?', 'Is Pat at school?',
  /* a shout or a surprise: an exclamation mark */
  'Goal!', 'Stop!', 'Look out!', 'What a shot!', 'What a big cake!', 'Oh no, the ball is in the pond!', 'Help!',
  'What a good goal!', 'Yum!',
];

/* lists of three: a comma between the first two, "and" before the last */
export const LIST_SENTENCES: string[] = [
  'We have a hat, a cup and a bag.', 'Sam has a dog, a cat and a pig.', 'In the box is a ball, a net and a bell.',
  'The fox, the hen and the duck sat in the sun.', 'We got jam, cake and milk.', 'Pack a hat, a cup and a ball.',
  'Tom can kick, run and jump.', 'Meg, Ben and I play in the park.', 'I have a red, a blue and a green kite.',
  'The pig, the cow and the duck are on the farm.',
];

/* the long way = the short way, the apostrophe where the letters were */
export const CONTRACTIONS: string[] = [
  "do not = don't", "can not = can't", "it is = it's", "is not = isn't", "did not = didn't", "will not = won't",
  "he is = he's", "she is = she's", "we are = we're", "they are = they're", "I will = I'll", "you are = you're",
  "was not = wasn't", "has not = hasn't", "we will = we'll",
];

/* who has what, for "It is Sam's hat" */
export const POSSESSIONS: string[] = ['hat', 'cup', 'bag', 'ball', 'kite', 'bike', 'box', 'bed'];
export const ANIMAL_OWNERS: string[] = ['dog:bone', 'cat:bed', 'pig:mud', 'hen:egg', 'fox:box', 'duck:pond'];

/*  Word Positions — naming words (n), doing words (v) and describing words (d),
 *  each tagged in a sentence where only that reading makes sense ("the dog
 *  ran": dog names, ran does). The words left untagged (the, a, to) are none
 *  of the three. Every word is one he can read, or one with an ending he has
 *  learnt (jumps, kicked): the content test checks.  */
/*  Build a Sentence — joining two ideas with and, but, so or because. The
 *  joining word in brackets, then after a bar the joining words that are
 *  plainly wrong there: never one that would also make sense ("We had a swim
 *  [because] it was hot" never offers "and"). Every word one he can read, or
 *  one with -s, -ing or -ed on a word he can.  */
export const JOIN_SENTENCES: string[] = [
  'I have a bat [and] I have a ball. | because so', 'Tom can run [and] Tom can jump. | because so',
  'The dog is big [and] the dog is black. | because', 'We kick the ball [and] we run fast. | because',
  'I can run fast [but] I did not win. | because so', 'The sun is out [but] it is cold. | because so',
  'I like fish [but] I do not like jam. | because so', 'Max kicked the ball [but] it hit the post. | because',
  'It was hot [so] we had a swim. | because', 'The bus was late [so] we had to run. | because',
  'It is raining [so] we play in the shed. | because', 'I fell over [so] Tom helped me up. | because',
  'We had a swim [because] it was hot. | so', 'We had to run [because] the bus was late. | so',
  'The dog is wet [because] it is raining. | so', 'Tom helped me up [because] I fell over. | so',
];

/*  Build a Sentence — two sentences made one with "and": the two, then the
 *  one they make.  */
export const TWO_SENTENCES: string[] = [
  'Sam has a hat. | Sam has a bag. | Sam has a hat and a bag.', 'I can run. | I can jump. | I can run and jump.',
  'The dog is big. | The dog is black. | The dog is big and black.', 'We play in the park. | We play at school. | We play in the park and at school.',
  'Meg got a kite. | Meg got a cake. | Meg got a kite and a cake.', 'The frog can hop. | The frog can swim. | The frog can hop and swim.',
  'Tom kicked the ball. | Tom got a goal. | Tom kicked the ball and got a goal.', 'I like red. | I like green. | I like red and green.',
];

export const WORD_KIND_SENTENCES: string[] = [
  'The big:d dog:n sat:v.', 'A red:d bus:n stops:v.', 'The fast:d fox:n jumps:v.', 'My old:d hat:n fell:v.',
  'The wet:d duck:n swims:v.', 'The hot:d sun:n shines:v.', 'The sad:d cat:n sat:v on the mat:n.',
  'The long:d train:n went:v by.', 'The happy:d kid:n kicks:v the ball:n.', 'A thick:d book:n fell:v off the bed:n.',
  'The quick:d frog:n hops:v on the log:n.', 'The new:d ball:n went:v in the net:n.', 'A cold:d wind:n blows:v.',
  'The green:d frog:n sat:v on a rock:n.', 'A brown:d cow:n sat:v in the grass:n.', 'The bright:d star:n shines:v.',
  'The black:d pig:n digs:v in the mud:n.', 'The red:d hen:n sat:v on her eggs:n.', 'A loud:d bell:n rings:v.',
  'The dark:d storm:n hit:v the town:n.', 'The quiet:d fish:n swims:v.', 'The white:d boat:n rocks:v on the sea:n.',
  'My best:d friend:n kicked:v the ball:n.', 'The thin:d cat:n jumped:v up.',
];

/*  Opposites and Same — pairs he can read. A word can be in more than one
 *  pair; the game never offers a wrong choice that is also right (close is
 *  the same as shut, so it is never beside shut as the opposite of open).  */
export const OPPOSITES: string[] = [
  'hot cold', 'up down', 'fast slow', 'in out', 'open shut', 'wet dry', 'day night', 'long short', 'happy sad',
  'light dark', 'old new', 'push pull', 'start end', 'high low', 'thick thin', 'loud quiet', 'first last',
  'left right', 'yes no', 'come go', 'front back', 'under over', 'boy girl', 'king queen',
];
export const SAME_MEANING: string[] = [
  'fast quick', 'shut close', 'start begin', 'big large', 'shout yell', 'smile grin', 'sleep nap', 'rock stone',
  'shop store', 'kid child',
];
/* two words he can read that make one: foot + ball = football */
export const COMPOUND_WORDS: string[] = [
  'foot ball', 'sun shine', 'bed room', 'play ground', 'snow man', 'cup cake', 'pan cake', 'hand bag', 'back pack',
  'goal post', 'star fish', 'hill top', 'farm yard', 'dust bin', 'in side', 'out side', 'some thing', 'tooth brush',
  'bed time', 'gold fish', 'home work', 'week end', 'rain coat', 'moon light', 'sun light', 'light house',
];

/*  Build a Sentence — does it make sense? Reading his own writing back.
 *
 *  A word missing: the word in brackets is taken out, and after the bar
 *  come words that cannot put it right wherever they go (never one of the
 *  same kind: a missing "to" is never offered "at"). Two words swapped: the
 *  two in braces are shown the wrong way round. Every word one he can read. */
export const SENSE_MISSING: string[] = [
  'We play [in] the park. | red cat', 'The dog is [in] the mud. | run big', 'Sam has [a] red hat. | is to',
  'I kick the ball [to] Jack. | cat big', 'The frog sat [on] a log. | hot pig', 'Tom can [run] fast. | the a',
  'The bus [is] late. | and on', 'Meg [got] a kite. | the in', 'The sun [is] hot. | at red',
  'The hen is in [the] shed. | run sat', 'Max and Kim [got] the cake. | in big', 'Can you [kick] the ball? | dog red',
  'Where [is] my hat? | the run', 'The fish swim [in] the pond. | cat red', 'Did we [win] the match? | the red',
];
export const SENSE_SWAPS: string[] = [
  'The dog {is in} the mud.', 'I have a {big box}.', 'Sam {has a} red hat.', 'We play {on Monday}.',
  'Tom {can run} fast.', 'The frog sat {on a} log.', 'Can you {kick the} ball?', 'Where {is my} hat?',
  'The {red hen} is in the shed.', 'I kick the ball {to Jack}.',
];

/*  Wow Words — a plain word swapped for one that says more. The picture,
 *  the sentence with its plain word in brackets, the better word, then the
 *  words that do not fit what is happening (the sentence always says enough
 *  to rule them out), and what the better word means, said after. Every word
 *  in a sentence and every choice is one he can read.  */
export const WOW_SAID: string[] = [
  '🤫 | "The baby is asleep," [said] Meg. | whispered | shouted yelled | said very softly',
  '⚽ | "Goal!" [said] Tom, as loud as he could. | shouted | whispered asked | said very loudly',
  '😭 | "My leg hurts!" [said] Ben, with tears on his face. | cried | asked whispered | said with tears',
  '📣 | "Come in for lunch!" [said] the teacher from the end of the field. | called | whispered asked | said loudly to someone far away',
  '😠 | "Get off my grass!" [said] the man, cross with us. | yelled | whispered asked | said loudly and crossly',
];
export const WOW_WENT: string[] = [
  '🏃 | Tom [went] to the goal as fast as he could. | raced | tripped splashed | went very fast',
  '🐸 | The frog [went] from rock to rock. | hopped | splashed crashed | went with little jumps',
  '🦆 | The ducks [went] in the pond. | splashed | crashed tripped | went in the water with a splash',
  '🚗 | The car [went] into the wall with a bang. | crashed | skipped hopped | hit something hard',
  '🐶 | The dog [went] up to catch the ball. | jumped | tripped splashed | went up into the air',
  '⏰ | We were late, so we [went] to the bus. | rushed | tripped crashed | went in a hurry',
];
export const WOW_DESCRIBE: string[] = [
  '🥵 | It was a [hot] day, so we had a swim. | boiling | silent afraid | very, very hot',
  '🌧️ | The dog was [wet] from the rain. | soaking | boiling bright | wet all over',
  '🐳 | The whale was so [big] it was as long as a bus. | huge | sweet silent | very, very big',
  '🌙 | At night the house was [quiet], with no sound at all. | silent | cheerful soaking | making no sound at all',
  '😄 | Sam was [happy] at his party, with a smile on his face. | cheerful | afraid sad | happy and smiling',
  '🤝 | Sam was [good] to the new boy. | kind | boiling soaking | good to others, and caring',
  '🍰 | The cake was [good], with lots of jam and cream. | sweet | silent afraid | tasting of sugar',
];

/*  Story Order — what happened first, next and last.
 *
 *  Pictures that come in one order (an egg, a chick, a hen), each named for
 *  saying aloud; then little stories of three or four sentences that can
 *  only go one way; then a question about who or where in each Read and
 *  Point story (the right answer first, then two that are wrong).  */
export const PICTURE_ORDERS: string[] = [
  '🥚 egg, 🐣 chick, 🐔 hen', '🌱 seed, 🌿 plant, 🌳 tree', '🥚 egg, 🐛 caterpillar, 🦋 butterfly',
  '🌅 morning, ☀️ day, 🌙 night', '☁️ clouds, 🌧️ rain, 🌈 rainbow', '👶 baby, 🧒 child, 🧓 grandad',
  '❄️ snow, ⛄ snowman, 💧 water', '🐄 cow, 🥛 milk, 🧀 cheese', '🌾 wheat, 🍞 bread, 🥪 sandwich',
  '🌑 no moon, 🌓 half moon, 🌕 full moon',
];
export const STORY_ORDERS: string[] = [
  'I put on my boots. | I go to the park. | I kick the ball in the net.',
  'We got in the car. | We went to the beach. | We had a swim in the sea.',
  'The rain fell all day. | The pond got big. | The ducks had a swim in it.',
  'It got dark. | I got in bed. | I went to sleep.',
  'The ball went up. | It hit the post. | It fell in the net!',
  'We went to the shop. | We got some milk. | We went home with it.',
  'I fell off my bike. | I cut my leg. | Mother hugged me.',
  'The dog jumped in the pond. | The dog got wet. | The dog shook, and we got wet too!',
  'I was hot. | I got a cup of water. | I had a sip. | Then I was not hot.',
  'The cat saw a mouse. | The cat jumped at it. | The mouse hid in a hole. | The cat sat and was sad.',
  'We took the kite to the hill. | The wind took it up. | It went up and up. | Then it fell in a tree.',
  'The snow fell all night. | In the morning it was white. | We had fun in the snow. | Then the sun was out, and the snow went away.',
  'We got to the match. | The match started. | Our team got a goal. | We won the match!',
  'I got my bag. | I went to school. | I sat at my desk all day. | At three I went home.',
];
export const STORY_QUESTIONS: string[] = [
  'Ants | Where did the ants sit? | In a tin | In a hat | On a pan',
  'I Spin | What did I sit on? | The ants | The dog | The mat',
  'The Big Kick | Where did the ball go? | In the net | In the pond | Up a tree',
  'The Duck | Where did the duck sit? | On a rock | On a log | In the mud',
  'The Fox and the Frog | Who fell in the pond? | The frog | The fox | The duck',
  'My Big Box | What did I hit the bell with? | The bat | The hat | The box',
  'Lunch at the Shop | Where did we go for lunch? | The shop | The park | The beach',
  'The Goal | When do we play? | At three | At night | At ten',
  'The Night Train | Where did we sit? | By the window | On the roof | In the boat',
  'Football at the Park | Who took the football? | A dog | My brother | A cat',
  'The Storm | What did we do in the storm? | We read a book | We went to the park | We had a swim',
  'The Bike Race | How many of us were in the race? | Five | Two | Ten',
  'The Kite | Where did the kite end up? | In a tree | On the roof | In the pond',
  'Draw with Me | Where was the hare? | At the farm | At the park | At the beach',
];

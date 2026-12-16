/* Then and Now: how everyday things have changed, from long ago to today.
 * NSW History K–10 (2012), Stage 1: "then and now", "a long time ago",
 * "old and new"; sequencing objects from the past; daily life compared
 * with parents' and grandparents' childhoods (leisure, communications),
 * with questions to ask them; and the impact of changing technology,
 * sequenced over time, and what difference each new thing made. HSIE K–6 (2024) keeps how communication has
 * changed. In English and Portuguese, with the geography games' flags.
 *
 * Each "job" (lighting the house, talking to someone far away, getting
 * about) has its things from oldest to newest, so which is older is never
 * in doubt. */

import type { Step } from './maths';
import type { Both, Lang } from './pt';

/** a thing; `screen` for a phone, tablet or computer, which do nearly every job today */
export interface Thing { pic: string; name: Both; screen?: true }
export interface Job {
  id: string;
  /** what people used these things for: "to light their homes" */
  doing: Both;
  /** oldest first */
  things: Thing[];
}

export const JOBS: Job[] = [
  {
    id: 'light', doing: { en: 'to light their homes at night', pt: 'para iluminar a casa à noite' },
    things: [{ pic: '🔥', name: { en: 'a fire', pt: 'uma fogueira' } }, { pic: '🕯️', name: { en: 'a candle', pt: 'uma vela' } }, { pic: '💡', name: { en: 'a light bulb', pt: 'uma lâmpada' } }],
  },
  {
    id: 'talk', doing: { en: 'to talk to someone far away', pt: 'para falar com alguém longe' },
    things: [{ pic: '✉️', name: { en: 'a letter', pt: 'uma carta' } }, { pic: '☎️', name: { en: 'a phone with a cord', pt: 'um telefone com fio' } }, { pic: '📱', name: { en: 'a mobile phone', pt: 'um celular' }, screen: true }],
  },
  {
    id: 'travel', doing: { en: 'to go on a long trip', pt: 'para fazer uma viagem longa' },
    things: [{ pic: '🐎', name: { en: 'a horse and cart', pt: 'uma carroça' } }, { pic: '🚂', name: { en: 'a steam train', pt: 'um trem a vapor' } }, { pic: '✈️', name: { en: 'a plane', pt: 'um avião' } }],
  },
  {
    id: 'write', doing: { en: 'to write', pt: 'para escrever' },
    things: [{ pic: '🪶', name: { en: 'a feather pen', pt: 'uma pena com tinta' } }, { pic: '🖊️', name: { en: 'a pen', pt: 'uma caneta' } }, { pic: '💻', name: { en: 'a computer', pt: 'um computador' }, screen: true }],
  },
  {
    id: 'pictures', doing: { en: 'to make a picture of someone', pt: 'para fazer o retrato de alguém' },
    things: [{ pic: '🎨', name: { en: 'a painting', pt: 'uma pintura' } }, { pic: '📷', name: { en: 'a camera with film', pt: 'uma câmera com filme' } }, { pic: '🤳', name: { en: 'a phone camera', pt: 'a câmera do celular' }, screen: true }],
  },
  {
    id: 'match', doing: { en: 'to follow a football match far away', pt: 'para acompanhar um jogo de futebol longe' },
    things: [{ pic: '📻', name: { en: 'a radio', pt: 'um rádio' } }, { pic: '📺', name: { en: 'a television', pt: 'uma televisão' } }, { pic: '📱', name: { en: 'a tablet or phone', pt: 'um tablet ou celular' }, screen: true }],
  },
  {
    id: 'cold', doing: { en: 'to keep food cold', pt: 'para manter a comida fria' },
    things: [{ pic: '🧊', name: { en: 'a box with a block of ice', pt: 'uma caixa com uma barra de gelo' } }, { pic: '🧰', name: { en: 'an ice chest', pt: 'uma geladeira de gelo' } }, { pic: '❄️', name: { en: 'a fridge', pt: 'uma geladeira elétrica' } }],
  },
  {
    id: 'wash', doing: { en: 'to wash their clothes', pt: 'para lavar a roupa' },
    things: [{ pic: '🏞️', name: { en: 'a river', pt: 'o rio' } }, { pic: '🪣', name: { en: 'a bucket and a washboard', pt: 'um balde e uma tábua de lavar' } }, { pic: '🫧', name: { en: 'a washing machine', pt: 'uma máquina de lavar' } }],
  },
  {
    id: 'floor', doing: { en: 'to clean the floor', pt: 'para limpar o chão' },
    things: [{ pic: '🧹', name: { en: 'a broom', pt: 'uma vassoura' } }, { pic: '🔌', name: { en: 'a vacuum cleaner', pt: 'um aspirador de pó' } }, { pic: '🤖', name: { en: 'a robot vacuum', pt: 'um robô aspirador' } }],
  },
];

export type Task = 'older' | 'today' | 'timeline' | 'grandparents' | 'football' | 'difference';
export interface HistoryStep extends Step { task: Task }
export const HISTORY_STEPS: HistoryStep[] = [
  { name: 'Which is from long ago?', task: 'older' },
  { name: 'What do we use today?', task: 'today' },
  { name: 'Oldest to newest', task: 'timeline' },
  { name: 'When Grandma and Grandpa were six', task: 'grandparents' },
  { name: 'Football long ago', task: 'football' },
  /* after the others, so a saved step keeps its place */
  { name: 'What difference did it make?', task: 'difference' },
];

/** when his grandparents were his age, about fifty years ago: the answer
    first; each ends with something to go and ask them */
export const GRANDPARENTS: { ask: Both; picture: string; options: Both[]; why: Both }[] = [
  {
    ask: { en: 'When your grandparents were six, how did they listen to music?', pt: 'Quando seus avós tinham seis anos, como eles ouviam música?' }, picture: '🎶',
    options: [{ en: 'On records and the radio', pt: 'Em discos e no rádio' }, { en: 'On a phone', pt: 'No celular' }, { en: 'On a tablet', pt: 'No tablet' }],
    why: { en: 'They played records and listened to the radio. Ask them what songs they liked!', pt: 'Eles tocavam discos e ouviam rádio. Pergunte a eles de que músicas gostavam!' },
  },
  {
    ask: { en: 'When your grandparents were six, how did they take photos?', pt: 'Quando seus avós tinham seis anos, como eles tiravam fotos?' }, picture: '📷',
    options: [{ en: 'With a camera and film', pt: 'Com uma câmera e filme' }, { en: 'With a phone', pt: 'Com o celular' }, { en: 'With a tablet', pt: 'Com o tablet' }],
    why: { en: 'They used a camera with film, and waited days to see the photos. Ask to see some!', pt: 'Eles usavam câmera com filme e esperavam dias para ver as fotos. Peça para ver algumas!' },
  },
  {
    ask: { en: 'When your grandparents were six, how did they call a friend?', pt: 'Quando seus avós tinham seis anos, como eles ligavam para um amigo?' }, picture: '☎️',
    options: [{ en: 'On a phone with a cord at home', pt: 'No telefone com fio de casa' }, { en: 'On a video call', pt: 'Por chamada de vídeo' }, { en: 'On a mobile phone', pt: 'No celular' }],
    why: { en: 'They used the family phone, with a cord, at home. Ask them if they remember the number!', pt: 'Eles usavam o telefone de casa, com fio. Pergunte se eles lembram o número!' },
  },
  {
    ask: { en: 'When your grandparents were six, how did they watch cartoons?', pt: 'Quando seus avós tinham seis anos, como eles viam desenho animado?' }, picture: '📺',
    options: [{ en: 'On a TV, at the time they were on', pt: 'Na TV, na hora em que passava' }, { en: 'On a tablet, any time', pt: 'No tablet, a qualquer hora' }, { en: 'On a phone', pt: 'No celular' }],
    why: { en: 'They watched on TV, only when the show was on. Ask them which cartoons they liked!', pt: 'Eles viam na TV, só na hora em que passava. Pergunte de quais desenhos eles gostavam!' },
  },
  {
    ask: { en: 'When your grandparents were six, how did they find out about something?', pt: 'Quando seus avós tinham seis anos, como eles descobriam as coisas?' }, picture: '🔎',
    options: [{ en: 'In a book, or by asking someone', pt: 'Num livro, ou perguntando a alguém' }, { en: 'On the internet', pt: 'Na internet' }, { en: 'By asking a phone', pt: 'Perguntando ao celular' }],
    why: { en: 'There was no internet: they looked in books, or asked a grown-up.', pt: 'Não tinha internet: eles procuravam nos livros ou perguntavam a um adulto.' },
  },
];

/** football then and now: the answer first among its options */
export const FOOTBALL_THEN: { ask: Both; picture: string; options: Both[]; why: Both }[] = [
  {
    ask: { en: 'Long ago, what were footballs made of?', pt: 'Antigamente, do que eram feitas as bolas de futebol?' }, picture: '⚽',
    options: [{ en: 'Leather, laced up', pt: 'Couro, com cadarço' }, { en: 'Plastic, with lights', pt: 'Plástico, com luzes' }, { en: 'Glass', pt: 'Vidro' }],
    why: { en: 'Long ago a football was leather, laced up. It got very heavy in the rain!', pt: 'Antigamente a bola era de couro, com cadarço. Ficava pesadíssima na chuva!' },
  },
  {
    ask: { en: 'Long ago, what were football boots like?', pt: 'Antigamente, como eram as chuteiras?' }, picture: '👞',
    options: [{ en: 'Heavy leather, up over the ankle', pt: 'De couro pesado, acima do tornozelo' }, { en: 'Light and bright', pt: 'Leves e coloridas' }, { en: 'Made of paper', pt: 'Feitas de papel' }],
    why: { en: 'Old boots were heavy leather, up over the ankle, with hard toes.', pt: 'As chuteiras antigas eram de couro pesado, acima do tornozelo, com a ponta dura.' },
  },
  {
    ask: { en: 'Long ago, before television, how did people far away follow a match?', pt: 'Antigamente, antes da televisão, como as pessoas longe acompanhavam um jogo?' }, picture: '🏟️',
    options: [{ en: 'On the radio', pt: 'Pelo rádio' }, { en: 'On a phone', pt: 'Pelo celular' }, { en: 'On a tablet', pt: 'Pelo tablet' }],
    why: { en: 'Before television, people listened to the match on the radio.', pt: 'Antes da televisão, as pessoas ouviam o jogo pelo rádio.' },
  },
  {
    ask: { en: 'Long ago, did players have numbers on their shirts?', pt: 'Antigamente, os jogadores tinham números na camisa?' }, picture: '👕',
    options: [{ en: 'No', pt: 'Não' }, { en: 'Yes', pt: 'Sim' }],
    why: { en: 'No. Numbers on shirts came much later, so people could tell the players apart.', pt: 'Não. Os números na camisa vieram muito depois, para saber quem era quem.' },
  },
  {
    ask: { en: 'Today, what helps the referee check a goal?', pt: 'Hoje, o que ajuda o árbitro a conferir um gol?' }, picture: '📹',
    options: [{ en: 'Video', pt: 'O vídeo' }, { en: 'A pigeon', pt: 'Um pombo' }, { en: 'A candle', pt: 'Uma vela' }],
    why: { en: 'Today the referee can watch a video of the goal. Long ago, there was no video.', pt: 'Hoje o árbitro pode ver o vídeo do gol. Antigamente, não tinha vídeo.' },
  },
];

/** what a new thing changed in people's lives (the impact of changing
    technology): the answer first, the others plainly not what it did */
export const DIFFERENCE: { ask: Both; picture: string; options: Both[]; why: Both }[] = [
  {
    ask: { en: 'Long ago there were no fridges. What difference did the fridge make?', pt: 'Antigamente não existia geladeira. Que diferença a geladeira fez?' }, picture: '❄️',
    options: [{ en: 'Food stays fresh for longer', pt: 'A comida fica fresca por mais tempo' }, { en: 'Food got hotter', pt: 'A comida ficou mais quente' }, { en: 'People stopped eating vegetables', pt: 'As pessoas pararam de comer verduras' }],
    why: { en: 'A fridge keeps food cold, so it stays fresh for days, and people do not have to shop every day.', pt: 'A geladeira mantém a comida fria: ela fica fresca por dias, e as pessoas não precisam ir ao mercado todo dia.' },
  },
  {
    ask: { en: 'Long ago, clothes were washed by hand. What difference did the washing machine make?', pt: 'Antigamente, a roupa era lavada à mão. Que diferença a máquina de lavar fez?' }, picture: '🫧',
    options: [{ en: 'Washing takes less time and hard work', pt: 'Lavar roupa leva menos tempo e menos esforço' }, { en: 'Clothes got dirtier', pt: 'A roupa ficou mais suja' }, { en: 'People wore no clothes', pt: 'As pessoas ficaram sem roupa' }],
    why: { en: 'Washing by hand took a whole day of hard work. A machine does it while people do other things.', pt: 'Lavar à mão levava um dia inteiro de trabalho pesado. A máquina lava enquanto as pessoas fazem outras coisas.' },
  },
  {
    ask: { en: 'Long ago, homes were lit by fires and candles. What difference did the light bulb make?', pt: 'Antigamente, as casas eram iluminadas com fogo e velas. Que diferença a lâmpada fez?' }, picture: '💡',
    options: [{ en: 'People can see at night, safely', pt: 'As pessoas enxergam à noite, com segurança' }, { en: 'The nights got shorter', pt: 'As noites ficaram mais curtas' }, { en: 'People went to bed earlier', pt: 'As pessoas passaram a dormir mais cedo' }],
    why: { en: 'A light bulb gives bright light at the flick of a switch, with no flame to start a fire.', pt: 'A lâmpada dá uma luz forte com um clique no interruptor, sem chama para começar um incêndio.' },
  },
  {
    ask: { en: 'Long ago, people far away sent letters. What difference did the phone make?', pt: 'Antigamente, quem estava longe mandava cartas. Que diferença o telefone fez?' }, picture: '☎️',
    options: [{ en: 'We can talk straight away', pt: 'Podemos conversar na mesma hora' }, { en: 'Letters got longer', pt: 'As cartas ficaram mais compridas' }, { en: 'People talked less', pt: 'As pessoas conversaram menos' }],
    why: { en: 'A letter took days or weeks to arrive. On the phone, we hear each other straight away.', pt: 'Uma carta levava dias ou semanas para chegar. Pelo telefone, a gente se ouve na mesma hora.' },
  },
  {
    ask: { en: 'Long ago, a trip across the world was by ship. What difference did the plane make?', pt: 'Antigamente, uma viagem para o outro lado do mundo era de navio. Que diferença o avião fez?' }, picture: '✈️',
    options: [{ en: 'A long trip takes hours, not weeks', pt: 'Uma viagem longa leva horas, não semanas' }, { en: 'People walked further', pt: 'As pessoas andaram mais a pé' }, { en: 'The world got bigger', pt: 'O mundo ficou maior' }],
    why: { en: 'A ship took weeks to cross the world. A plane does it in a day.', pt: 'Um navio levava semanas para atravessar o mundo. Um avião faz isso em um dia.' },
  },
  {
    ask: { en: 'Long ago, you had to be at the ground to see a match. What difference did television make?', pt: 'Antigamente, para ver um jogo era preciso estar no estádio. Que diferença a televisão fez?' }, picture: '📺',
    options: [{ en: 'People far away can watch the match', pt: 'Quem está longe pode assistir ao jogo' }, { en: 'Matches got longer', pt: 'Os jogos ficaram mais longos' }, { en: 'Footballs got bigger', pt: 'As bolas ficaram maiores' }],
    why: { en: 'Before television, people went to the ground or listened on the radio. Now people far away watch the match.', pt: 'Antes da televisão, as pessoas iam ao estádio ou ouviam pelo rádio. Hoje quem está longe assiste ao jogo.' },
  },
  {
    ask: { en: 'Long ago, a picture of someone had to be painted. What difference did the camera make?', pt: 'Antigamente, o retrato de alguém tinha que ser pintado. Que diferença a câmera fez?' }, picture: '📷',
    options: [{ en: 'Anyone can keep pictures of people and places', pt: 'Qualquer um pode guardar fotos de pessoas e lugares' }, { en: 'Paintings got bigger', pt: 'As pinturas ficaram maiores' }, { en: 'People stopped smiling', pt: 'As pessoas pararam de sorrir' }],
    why: { en: 'A painting took a long time, and cost a lot. A camera takes a picture in a moment.', pt: 'Uma pintura levava muito tempo e custava caro. A câmera tira uma foto num instante.' },
  },
];

/* ── the questions ──────────────────────────────────────────────────── */

export interface HistoryQuestion {
  task: Task;
  ask: Both;
  /** a big picture over the question */
  picture?: string;
  caption?: Both;
  options: string[];
  labels: Record<string, Both & { pic?: string }>;
  answer: string;
  why: Both;
  /** to tap in order, oldest first */
  order?: Thing[];
}

type Rand = () => number;
const int = (r: Rand, n: number): number => Math.floor(r() * n);
const pickOf = <T>(list: readonly T[], r: Rand): T => list[int(r, list.length)];
const shuffle = <T>(list: readonly T[], r: Rand): T[] => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) { const j = int(r, i + 1); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
};
const cap = (s: string): string => s[0].toUpperCase() + s.slice(1);
const both = (f: (l: Lang) => string): Both => ({ en: f('en'), pt: f('pt') });

export function historyQuestion(task: Task, r: Rand = Math.random): HistoryQuestion {
  if (task === 'older') {
    const job = pickOf(JOBS, r);
    /* two of its things, never the same: the earlier one is older */
    const [i, j] = shuffle([0, 1, 2], r).slice(0, 2).sort();
    const old = job.things[i];
    const newer = job.things[j];
    const keys = shuffle(['a', 'b'], r);
    const byKey: Record<string, Thing> = { [keys[0]]: old, [keys[1]]: newer };
    return {
      task, ask: both((l) => (l === 'en' ? `People used these ${job.doing.en}. Which one is from longer ago?` : `As pessoas usavam isto ${job.doing.pt}. Qual é o mais antigo?`)),
      options: ['a', 'b'], labels: Object.fromEntries(Object.entries(byKey).map(([k, t]) => [k, { ...t.name, en: cap(t.name.en), pt: cap(t.name.pt), pic: t.pic }])),
      answer: keys[0], why: both((l) => (l === 'en' ? `${cap(old.name.en)} came before ${newer.name.en}.` : `${cap(old.name.pt)} veio antes de ${newer.name.pt}.`)),
    };
  }
  if (task === 'today') {
    const job = pickOf(JOBS, r);
    const old = job.things[0];
    const now = job.things[job.things.length - 1];
    /* two newest things from other jobs that cannot do this one: never a
       phone, tablet or computer, which do nearly every job today */
    const others = shuffle(JOBS.filter((x) => x !== job && !x.things.at(-1)!.screen), r).slice(0, 2).map((x) => x.things.at(-1)!);
    const opts = shuffle([now, ...others], r);
    return {
      task, ask: both((l) => (l === 'en' ? `Long ago, people used ${old.name.en} ${job.doing.en}. What do we use today?` : `Antigamente, as pessoas usavam ${old.name.pt} ${job.doing.pt}. O que usamos hoje?`)),
      picture: old.pic, caption: { en: cap(old.name.en), pt: cap(old.name.pt) },
      options: opts.map((t) => t.pic), labels: Object.fromEntries(opts.map((t) => [t.pic, { en: cap(t.name.en), pt: cap(t.name.pt), pic: t.pic }])), answer: now.pic,
      why: both((l) => (l === 'en' ? `Today we use ${now.name.en} ${job.doing.en}.` : `Hoje usamos ${now.name.pt} ${job.doing.pt}.`)),
    };
  }
  if (task === 'timeline') {
    const job = pickOf(JOBS, r);
    return {
      task, ask: both((l) => (l === 'en' ? `Things people used ${job.doing.en}. Put them in order, oldest first.` : `Coisas que as pessoas usavam ${job.doing.pt}. Coloque em ordem, do mais antigo ao mais novo.`)),
      options: [], labels: {}, answer: job.things.map((t) => t.pic).join(' '), order: job.things,
      why: both((l) => `${job.things.map((t) => t.name[l]).join(l === 'en' ? ', then ' : ', depois ')}.`.replace(/^./, (c) => c.toUpperCase())),
    };
  }
  const f = pickOf(task === 'grandparents' ? GRANDPARENTS : task === 'difference' ? DIFFERENCE : FOOTBALL_THEN, r);
  const keys = f.options.map((_, i) => String(i));
  return {
    task, ask: f.ask, picture: f.picture, options: shuffle(keys, r), labels: Object.fromEntries(f.options.map((o, i) => [String(i), o])), answer: '0', why: f.why,
  };
}

export const CHEER = 'Good history detective work!';
export const SAYS = { yes: { en: 'Yes!', pt: 'Isso!' } as Both };

/** every line the game says, both ways, for the recordings */
export function historyLines(lang: Lang = 'en'): string[] {
  const out: string[] = lang === 'en' ? [CHEER] : [];
  for (const job of JOBS) {
    for (const task of ['today', 'timeline'] as const) {
      const q = historyQuestion(task, () => JOBS.indexOf(job) / JOBS.length + 0.001);
      out.push(q.ask[lang], q.why[lang]);
    }
    out.push(lang === 'en' ? `People used these ${job.doing.en}. Which one is from longer ago?` : `As pessoas usavam isto ${job.doing.pt}. Qual é o mais antigo?`);
    for (let i = 0; i < job.things.length; i += 1) {
      for (let j = i + 1; j < job.things.length; j += 1) {
        const [a, b] = [job.things[i], job.things[j]];
        out.push(lang === 'en' ? `${cap(a.name.en)} came before ${b.name.en}.` : `${cap(a.name.pt)} veio antes de ${b.name.pt}.`);
      }
    }
  }
  for (const f of [...GRANDPARENTS, ...FOOTBALL_THEN, ...DIFFERENCE]) out.push(f.ask[lang], f.why[lang]);
  return [...new Set(out)];
}

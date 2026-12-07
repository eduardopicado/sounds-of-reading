/* The grown-ups' corner: everything a parent sets, and how it is going.
 *
 * It used to sit under the game tiles on the home screen, one long panel of
 * chips that a child scrolled into and could change by accident. Now it is
 * its own page, reached from the home screen by holding a button for three
 * seconds (src/games/home.ts) — not a lock, just enough that a six-year-old
 * tapping about does not change his week. Grouped into cards, one question
 * each: who is playing (src/lib/profiles.ts), which sounds this week, how
 * it is going, how hard, how it sounds, and his progress saved to a file and
 * back (src/lib/backup.ts). */

import { el } from '../lib/dom';
import { read } from '../lib/storage';
import { describeVoice, englishVoices, onVoicesChanged, onlyCompactVoices, say } from '../lib/speech';
import { hasClip } from '../lib/audio';
import { LEVELS, PRACTICE_SOUNDS, sound, type Level, type Sound } from '../content/index';
import { chip, confirmButton, topbar } from '../ui/components';
import { clearStickers } from '../lib/stickers';
import { cleanName, settings, updateSettings } from '../lib/settings';
import { RECORDED_NAMES, sayName } from '../lib/name';
import { strongSounds, weakSounds } from '../lib/coach';
import { clearCrest, crestFromFile, crestOf, setCrest } from '../lib/crests';
import { MAX_PROFILES, addProfile, current as currentProfile, profiles, removeProfile, switchTo, type Profile } from '../lib/profiles';
import { MAX_BYTES, SAYS as BACKUP_SAYS, backupFile, fileName, makeBackup, openBackup, restoreBackup, saveFile, summarise, type Backup } from '../lib/backup';
import { GAMES } from './catalog';
import { TEAMS } from './teams';

const card = (title: string, cls: string, ...children: (Node | null)[]): HTMLElement =>
  el('section', { class: `gu-card ${cls}` }, el('h2', { text: title }), ...children);

const labelOf = (id: string): string => { try { return sound(id).label; } catch { return id; } };

export function mount(root: HTMLElement): () => void {
  /* ── this week's sounds ─────────────────────────────────────────────── */

  const summary = el('p', { class: 'now' });
  const levelRow = el('div', { class: 'row' });
  const soundRows = el('div', { class: 'sound-groups' });
  const thRow = el('div', { class: 'row' });

  const inLevels = (): Sound[] => {
    const levels = settings().levels;
    return levels.length ? PRACTICE_SOUNDS.filter((s) => levels.includes(s.level)) : PRACTICE_SOUNDS;
  };

  function describe(): string {
    const { levels, sounds } = settings();
    const levelText = levels.length ? `Level ${levels.join(', ')}` : 'All levels';
    if (!sounds.length) return `${levelText} — every sound`;
    const labels = sounds.map(labelOf);
    const shown = labels.slice(0, 6).join(', ');
    return `${levelText} — ${shown}${labels.length > 6 ? ` and ${labels.length - 6} more` : ''}`;
  }

  function soundChip(s: Sound): HTMLButtonElement {
    const merge = settings().mergeTh;
    if (merge && s.group === 'th') {
      const on = settings().sounds.includes('th-voiced') || settings().sounds.includes('th-unvoiced');
      return chip('th', on, () => {
        const without = settings().sounds.filter((id) => id !== 'th-voiced' && id !== 'th-unvoiced');
        updateSettings({ sounds: on ? without : [...without, 'th-voiced', 'th-unvoiced'] });
        draw();
      }, s.tones.light);
    }
    return chip(s.label, settings().sounds.includes(s.id), () => {
      const list = settings().sounds;
      updateSettings({ sounds: list.includes(s.id) ? list.filter((x) => x !== s.id) : [...list, s.id] });
      draw();
    }, s.tones.light);
  }

  function drawWeek(): void {
    summary.textContent = describe();

    levelRow.replaceChildren(el('span', { class: 'lbl', text: 'Levels' }));
    levelRow.append(chip('All', settings().levels.length === 0, () => {
      updateSettings({ levels: [], sounds: [] });
      draw();
    }));
    for (const lv of LEVELS) {
      levelRow.append(chip(String(lv.n), settings().levels.includes(lv.n), () => {
        const levels = settings().levels;
        const next = (levels.includes(lv.n) ? levels.filter((x) => x !== lv.n) : [...levels, lv.n].sort((a, b) => a - b)) as Level[];
        const stillThere = next.length ? PRACTICE_SOUNDS.filter((s) => next.includes(s.level)) : PRACTICE_SOUNDS;
        updateSettings({
          levels: next,
          sounds: settings().sounds.filter((id) => stillThere.some((s) => s.id === id)),
        });
        draw();
      }, undefined, lv.blurb.split(' ').slice(0, 3).join(' ')));
    }

    /* the sounds of the levels in play, one line per level, so the list
       reads like the school's sheet rather than one long jumble */
    soundRows.replaceChildren(
      el('span', { class: 'lbl', text: 'Sounds' }),
      el('div', { class: 'row' }, chip('All', settings().sounds.length === 0, () => {
        updateSettings({ sounds: [] });
        draw();
      }), el('span', { class: 'tag', text: 'or only the ones picked below' })),
    );
    const pool = inLevels();
    for (const lv of LEVELS) {
      const mine = pool.filter((s) => s.level === lv.n);
      if (!mine.length) continue;
      const row = el('div', { class: 'row sound-group' }, el('span', { class: 'group-name', text: `Level ${lv.n}` }));
      let shownTh = false;
      for (const s of mine) {
        if (settings().mergeTh && s.group === 'th') {
          if (shownTh) continue;
          shownTh = true;
        }
        row.append(soundChip(s));
      }
      soundRows.append(row);
    }

    thRow.replaceChildren(chip('Merge the two th sounds', settings().mergeTh, () => {
      updateSettings({ mergeTh: !settings().mergeTh });
      draw();
    }, undefined, 'them and thin as one'));
  }

  /* ── how it is going ────────────────────────────────────────────────── */

  const reportEl = el('p', { class: 'coach-report' });
  const mathsList = el('div', { class: 'maths-progress' });

  function drawReport(): void {
    const good = strongSounds().map(labelOf);
    const hard = weakSounds().map(labelOf);
    if (!good.length && !hard.length) {
      reportEl.textContent = 'The coach is still watching. After a few games it will say which sounds are going well and which need practice.';
    } else {
      reportEl.replaceChildren(
        good.length ? el('span', {}, el('b', { text: 'Going well: ' }), good.join(', '), '. ') : '',
        hard.length ? el('span', {}, el('b', { text: 'Needs practice: ' }), hard.join(', '), '.') : '',
      );
    }

    /* each maths game remembers the step reached (src/games/maths-kit.ts) */
    const played: HTMLElement[] = [];
    const untried: string[] = [];
    for (const tile of GAMES) {
      const { ladder } = tile;
      if (!ladder) continue;
      const at = read<number | null>(`maths-step:${tile.path}`, null);
      if (typeof at !== 'number') { untried.push(tile.name); continue; }
      const step = Math.min(ladder.length - 1, Math.max(0, at));
      played.push(el('div', { class: 'mp-row', dataset: { game: tile.path } },
        el('span', { class: 'mp-name', text: `${tile.emoji} ${tile.name}` }),
        el('span', { class: 'mp-bar', 'aria-hidden': 'true' },
          el('i', { style: { width: `${Math.round(((step + 1) / ladder.length) * 100)}%` } })),
        el('span', { class: 'mp-step', text: `${ladder[step].name} · step ${step + 1} of ${ladder.length}` })));
    }
    mathsList.replaceChildren(
      el('span', { class: 'lbl', text: 'The step reached in each game' }),
      ...(played.length ? played : [el('p', { class: 'tag', text: 'No games with steps played yet.' })]),
      untried.length && played.length ? el('p', { class: 'tag', text: `Not tried yet: ${untried.join(', ')}.` }) : '',
    );
  }

  /* ── how hard ───────────────────────────────────────────────────────── */

  const challengeRow = el('div', { class: 'row' });
  function drawChallenge(): void {
    challengeRow.replaceChildren(
      chip('🏆 Pro mode', settings().pro, () => {
        updateSettings({ pro: !settings().pro });
        draw();
      }, undefined, 'harder games'),
      chip('🧑‍🏫 Coach', settings().coach, () => {
        updateSettings({ coach: !settings().coach });
        draw();
      }, undefined, 'picks words and levels'),
    );
  }

  /* ── how it sounds ──────────────────────────────────────────────────── */

  const soundRow = el('div', { class: 'row' });
  const voiceRow = el('div', { class: 'row' });

  function drawSound(): void {
    soundRow.replaceChildren(
      chip(settings().speech ? '🔊 Words spoken' : '🔇 Words silent', settings().speech, () => {
        updateSettings({ speech: !settings().speech });
        draw();
      }),
      chip(settings().sfx ? '🎵 Game sounds' : '🔕 No game sounds', settings().sfx, () => {
        updateSettings({ sfx: !settings().sfx });
        draw();
      }),
    );
  }

  function drawVoices(): void {
    const voices = englishVoices();
    voiceRow.replaceChildren(el('span', { class: 'lbl', text: 'Reading voice' }));
    if (!voices.length) {
      voiceRow.append(el('span', { class: 'tag', text: 'This device has no English voice installed, so words are shown but not spoken.' }));
      return;
    }

    const select = el('select', { 'aria-label': 'Which voice reads the words' },
      el('option', { value: '', text: 'Best available (' + describeVoice(voices[0]) + ')' }),
      ...voices.map((v) => el('option', {
        value: v.voiceURI,
        text: describeVoice(v),
        selected: settings().voiceURI === v.voiceURI ? 'selected' : undefined,
      })),
    );
    select.addEventListener('change', () => {
      updateSettings({ voiceURI: select.value || null });
      say('rain, sheep, quick');
    });

    voiceRow.append(select, el('button', {
      class: 'btn ghost small', type: 'button', text: '🔊 Try it',
      on: { click: () => say('rain, sheep, quick') },
    }));

    /* We used to send the parent to Settings to download a better voice.
       A new voice downloaded there does reach this list, but only in its
       standard version: an iPad with three Karens installed offers this page
       exactly one, the super-compact build, so downloading an Enhanced or
       Premium voice just costs several hundred megabytes. Say what is true
       instead. */
    /* and with the recordings shipped, this voice is only the fallback: a
       line that has a recording plays it whatever is picked here */
    if (hasClip('rain')) {
      voiceRow.append(el('p', { class: 'tag', style: { width: '100%', margin: '6px 0 0' },
        text: 'Most of what the app says is recorded, in an Australian voice (and a Brazilian one for the Portuguese), and those recordings play whatever is picked here. This voice reads only the rest: made-up words, and sentences with a number or a name in them. Try it uses this voice.' }));
    }
    if (onlyCompactVoices()) {
      voiceRow.append(el('p', { class: 'tag', style: { width: '100%', margin: '6px 0 0' },
        text: 'Safari offers a web page only the standard version of each voice. A new voice downloaded in Settings shows up here, but its Enhanced and Premium versions never do.' }));
    }
  }

  /* ── team crests ────────────────────────────────────────────────────── */

  /* His own side and the Rivals each have a crest slot of their own; a real
     team's crest is a separate thing, picked from the countries and clubs. */
  const teamName = (id: string): string => {
    const t = TEAMS.find((x) => x.id === id) ?? TEAMS[0];
    return t.kind === 'you' ? 'his own team' : t.kind === 'rivals' ? 'the Rivals' : t.name;
  };

  /** a crest, and the buttons to choose or remove it, for the team `which`
      names; `which` gives '' while no team is picked */
  function crestSlot(cls: string, which: () => string, ...lead: Node[]): { node: HTMLElement; draw: (said?: string) => void } {
    const shown = el('span', { class: 'gu-crest' });
    /* the picker opens from the label round it, which is what a finger taps */
    const file = el('input', { type: 'file', accept: 'image/*', class: 'gu-crest-file' });
    const pick = el('label', { class: 'btn ghost small gu-crest-pick' }, '🖼️ Choose a picture', file);
    const remove = el('button', { class: 'btn ghost small', type: 'button', text: 'Remove' });
    const said = el('p', { class: 'gu-crest-said', 'aria-live': 'polite' });
    const buttons = el('div', { class: 'gu-crest-buttons' }, pick, remove);

    function draw(text = ''): void {
      const id = which();
      const crest = id ? crestOf(id) : null;
      shown.hidden = !id;
      buttons.hidden = !id;
      shown.replaceChildren(crest ? el('img', { src: crest, alt: `The crest for ${teamName(id)}` }) : el('span', { class: 'none', text: 'No crest' }));
      file.setAttribute('aria-label', `Choose a picture for ${teamName(id)}`);
      remove.setAttribute('aria-label', `Remove the crest for ${teamName(id)}`);
      remove.hidden = !crest;
      said.textContent = text;
    }
    file.addEventListener('change', () => {
      const chosen = file.files?.[0];
      file.value = '';
      const id = which();
      if (!chosen || !id) return;
      crestFromFile(chosen).then(
        (crest) => { draw(setCrest(id, crest) ? `Saved for ${teamName(id)}, on this iPad.` : 'This iPad would not keep the picture. Try removing another crest first.'); drawOthers(); },
        () => draw('That picture would not open. Try a photo, or a PNG or JPEG file.'),
      );
    });
    remove.addEventListener('click', () => { clearCrest(which()); draw('Removed.'); drawOthers(); });
    return { node: el('div', { class: `gu-crest-slot ${cls}` }, shown, el('div', { class: 'gu-crest-who' }, ...lead), buttons, said), draw };
  }

  const who = (title: string, about: string): Node[] =>
    [el('strong', { text: title }), el('span', { class: 'gu-crest-about', text: about })];
  const ownSlot = crestSlot('you', () => 'you',
    ...who('⭐ His own team', 'The side called You, until he picks a real team to play for.'));
  const rivalSlot = crestSlot('rivals', () => 'rivals',
    ...who('🛡️ The Rivals', 'His favourite opponent: a friend’s team, or the club across town. To play them, pick 🛡️ Rivals under Play against in Penalty Shootout; every football game then plays them.'));

  const real = TEAMS.filter((t) => t.kind === 'country' || t.kind === 'club');
  const otherTeam = el('select', { 'aria-label': 'A real team' },
    el('option', { value: '', text: 'Choose a country or club' }),
    el('optgroup', { label: 'Countries' }, ...real.filter((t) => t.kind === 'country').map((t) => el('option', { value: t.id, text: `${t.flag} ${t.name}` }))),
    el('optgroup', { label: 'Clubs' }, ...real.filter((t) => t.kind === 'club').map((t) => el('option', { value: t.id, text: t.name }))));
  const otherSlot = crestSlot('other', () => otherTeam.value,
    el('strong', { text: 'A real team' }), otherTeam);
  /* the real teams that have one, each a tap away from being picked */
  const otherList = el('div', { class: 'gu-crest-list' });
  function drawOthers(): void {
    const kept = real.filter((t) => crestOf(t.id));
    otherList.replaceChildren(...(kept.length ? [el('span', { class: 'lbl', text: 'With a crest' })] : []),
      ...kept.map((t) => el('button', {
        type: 'button', class: 'gu-crest-kept', 'aria-label': t.name, title: t.name,
        on: { click: () => { otherTeam.value = t.id; otherSlot.draw(); } },
      }, el('img', { src: crestOf(t.id)!, alt: '' }))));
  }
  otherTeam.addEventListener('change', () => otherSlot.draw());

  function drawCrests(): void {
    ownSlot.draw();
    rivalSlot.draw();
    otherSlot.draw();
    drawOthers();
  }

  /* ── his name ─────────────────────────────────────────────────────── */

  const nameField = (label: string, key: 'name' | 'nickname', hint: string): HTMLElement => {
    const input = el('input', {
      type: 'text', class: 'gu-name', value: settings()[key], maxlength: '20', autocomplete: 'off',
      autocapitalize: 'words', spellcheck: 'false', placeholder: hint, 'aria-label': label,
    }) as HTMLInputElement;
    input.addEventListener('input', () => updateSettings({ [key]: cleanName(input.value) }));
    return el('label', { class: 'row' }, el('span', { class: 'lbl', text: label }), input);
  };
  const nameCard = card('His name', 'name',
    nameField('Name', 'name', 'Lucas'),
    nameField('Nickname', 'nickname', 'Luquinhas'),
    el('div', { class: 'row' }, el('button', {
      class: 'btn ghost small', type: 'button', text: '🔊 Hear it',
      on: { click: () => sayName() },
    })),
    el('p', { class: 'tag', text: `Said after a round, and on his football team. ${RECORDED_NAMES.join(' and ')} are recorded in Portuguese; any other name is read by this iPad's own voice. It stays on this iPad.` }));

  /* ── who is playing ───────────────────────────────────────────────── */

  const profileSaid = el('p', { class: 'gu-profile-said', 'aria-live': 'polite' });
  const profileList = el('ul', { class: 'gu-profiles' });
  /* everything reads the profile afresh */
  const reload = (): void => window.location.reload();
  function profileRow(p: Profile): HTMLElement {
    const inUse = p.id === currentProfile().id;
    const actions: Node[] = [];
    if (inUse) actions.push(el('span', { class: 'gu-profile-now', text: 'Playing now' }));
    else {
      actions.push(el('button', {
        class: 'btn ghost small', type: 'button', text: 'Play as', 'aria-label': `Play as ${p.name}`,
        on: { click: () => { if (switchTo(p.id)) reload(); else profileSaid.textContent = 'This iPad would not switch. Try again.'; } },
      }));
    }
    if (!p.main) {
      actions.push(confirmButton('Remove', 'Tap again to remove it and all it saved', () => {
        if (!removeProfile(p.id)) { profileSaid.textContent = 'This iPad would not remove it. Try again.'; return; }
        if (inUse) reload(); else { profileSaid.textContent = `Removed ${p.name}.`; drawProfiles(); }
      }));
    }
    return el('li', { class: `gu-profile${inUse ? ' in-use' : ''}`, dataset: { profile: p.id } },
      el('span', { class: 'gu-profile-emoji', text: p.emoji, 'aria-hidden': 'true' }),
      el('span', { class: 'gu-profile-name', text: p.main ? `${p.name} (his)` : p.name }),
      el('span', { class: 'gu-profile-actions' }, ...actions));
  }
  const newName = el('input', {
    type: 'text', class: 'gu-name', maxlength: '20', autocomplete: 'off', autocapitalize: 'words', spellcheck: 'false',
    placeholder: 'Testing', 'aria-label': 'New profile’s name',
  }) as HTMLInputElement;
  const addButtons = el('div', { class: 'row' });
  function add(copyHis: boolean): void {
    const made = addProfile(newName.value || 'Testing', copyHis);
    if (!made) {
      profileSaid.textContent = profiles().length > MAX_PROFILES ? `There can be ${MAX_PROFILES} besides his. Remove one first.` : 'This iPad would not keep a new profile. Free up some space and try again.';
      return;
    }
    newName.value = '';
    profileSaid.textContent = `Added ${made.emoji} ${made.name}. Tap Play as to use it.`;
    drawProfiles();
  }
  function drawProfiles(): void {
    const all = profiles();
    profileList.replaceChildren(...all.map(profileRow));
    const his = all[0].name;
    addButtons.replaceChildren(
      el('button', { class: 'btn ghost small', type: 'button', text: '➕ New, empty', on: { click: () => add(false) } }),
      el('button', { class: 'btn ghost small', type: 'button', text: `➕ New, a copy of ${his === 'His profile' ? 'his' : `${his}’s`} progress`, on: { click: () => add(true) } }));
  }
  const profileCard = card('Who’s playing', 'profiles',
    profileList,
    el('label', { class: 'row' }, el('span', { class: 'lbl', text: 'New profile' }), newName),
    addButtons,
    profileSaid,
    el('p', { class: 'tag', text: 'Each profile keeps its own levels, stickers, crests and progress, so you can try the games without changing his. Everything below is for the profile playing now. Profiles are switched only here; the home screen says when it is not his.' }));

  /* ── save and restore ─────────────────────────────────────────────── */

  const backupSaid = el('p', { class: 'gu-backup-said', 'aria-live': 'polite' });
  const saveButton = el('button', { class: 'btn ghost small', type: 'button', text: '💾 Save progress' });
  saveButton.addEventListener('click', () => {
    const backup = makeBackup();
    /* straight from the tap: the share sheet needs it */
    void saveFile(backupFile(backup)).then((how) => {
      backupSaid.textContent = how === 'cancelled' ? BACKUP_SAYS.cancelled : how === 'failed' ? BACKUP_SAYS.failed : BACKUP_SAYS.saved(fileName(backup));
    });
  });
  /* the picker opens from the label round it, which is what a finger taps;
     no accept filter, which on the iPad can grey out the very file wanted */
  const restoreFile = el('input', { type: 'file', class: 'gu-backup-file', 'aria-label': 'Choose a saved progress file' }) as HTMLInputElement;
  const restorePick = el('label', { class: 'btn ghost small gu-backup-pick' }, '📂 Restore progress', restoreFile);
  let pending: Backup | null = null;
  const pendingSaid = el('p', { class: 'gu-backup-summary' });
  const confirmRow = el('div', { class: 'gu-backup-confirm' }, pendingSaid,
    el('div', { class: 'row' },
      el('button', {
        class: 'btn small gu-backup-go', type: 'button', text: 'Restore',
        on: {
          click: () => {
            if (!pending) return;
            const done = restoreBackup(pending);
            pending = null;
            confirmRow.hidden = true;
            backupSaid.textContent = done ? BACKUP_SAYS.restored : BACKUP_SAYS.full;
            /* every game and setting reads it afresh */
            if (done) window.location.reload();
          },
        },
      }),
      el('button', {
        class: 'btn ghost small', type: 'button', text: 'Cancel',
        on: { click: () => { pending = null; confirmRow.hidden = true; backupSaid.textContent = ''; } },
      })));
  confirmRow.hidden = true;
  restoreFile.addEventListener('change', () => {
    const chosen = restoreFile.files?.[0];
    restoreFile.value = '';
    if (!chosen) return;
    pending = null;
    confirmRow.hidden = true;
    if (chosen.size > MAX_BYTES) { backupSaid.textContent = BACKUP_SAYS.big; return; }
    chosen.text().then((text) => {
      const opened = openBackup(text);
      if (!opened.ok) { backupSaid.textContent = opened.why; return; }
      pending = opened.backup;
      pendingSaid.textContent = `${summarise(opened.backup)} ${BACKUP_SAYS.replaces}`;
      backupSaid.textContent = '';
      confirmRow.hidden = false;
    }, () => { backupSaid.textContent = BACKUP_SAYS.unreadable; });
  });
  const backupCard = card('Save and restore', 'backup',
    el('p', { class: 'tag', text: 'The settings, levels, stickers, crests and how far he has got of the profile playing now, in one file. Save it before taking the app off the home screen (removing it deletes everything it has saved), to move to a new iPad, or just to keep a copy. Save to Files or AirDrop it to a phone: the app never sends it anywhere.' }),
    el('div', { class: 'row' }, saveButton, restorePick),
    confirmRow, backupSaid);

  function draw(): void {
    drawWeek();
    drawReport();
    drawChallenge();
    drawSound();
    drawCrests();
    drawProfiles();
  }

  drawVoices();
  /* Voices arrive asynchronously everywhere, and on iOS the downloaded ones
     only appear once the first tap has unlocked speech — so this redraws
     whenever the list actually grows, not just at load. */
  const stopWatchingVoices = onVoicesChanged(drawVoices);

  const node = el('div', { class: 'wrap grown-ups' },
    topbar({ title: 'Grown-ups', swash: 'corner', tagline: 'Set up the week and see how it is going.' }),
    profileCard,
    card("This week's sounds", 'week', summary, levelRow, soundRows, thRow,
      el('p', { class: 'tag', text: 'Every reading game starts from these. A game’s ⚙ can change them for one session.' })),
    card('How it is going', 'progress', reportEl, mathsList),
    nameCard,
    card('Challenge', 'challenge', challengeRow,
      el('p', { class: 'tag', text: 'Pro mode makes every game a notch harder. The coach gives more practice to the sounds that need it, and moves the week up a level when one is mastered.' })),
    card('Sound', 'sound', soundRow, voiceRow),
    card('Team crests', 'crests',
      el('p', { class: 'tag', text: 'A crest from this iPad’s pictures goes on that team’s shirts in the football games, and on its buttons in Futebol de Botão, cut to a circle: a square picture works best. It stays on this iPad. The app itself never comes with club crests, which belong to the clubs.' }),
      ownSlot.node, rivalSlot.node, el('div', { class: 'gu-crest-real' }, otherSlot.node, otherList)),
    card('Stickers', 'stickers',
      el('div', { class: 'row' },
        confirmButton('Start a new sticker book', 'Tap again to clear every sticker', () => { clearStickers(); }))),
    backupCard,
  );

  draw();
  root.append(node);
  return stopWatchingVoices;
}

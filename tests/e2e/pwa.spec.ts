/* The app-ness: installable, offline, and quiet on the network. */

import { expect, test } from '@playwright/test';
import { noProblems, noRecordings, openGame, seed, watchPage } from './helpers';
import { GAMES } from '../../src/games/catalog';

test.describe('progressive web app', () => {
  test('has a manifest that makes it installable as a home screen app', async ({ page, request }) => {
    await page.goto('/');
    const href = await page.locator('link[rel="manifest"]').getAttribute('href');
    expect(href).toBeTruthy();
    const manifest = await (await request.get(new URL(href!, 'http://localhost:4173/').toString())).json();

    expect(manifest.name).toBe('Sounds of Reading');
    expect(manifest.display).toBe('standalone');
    expect(manifest.lang).toBe('en-AU');
    const sizes = manifest.icons.map((i: { sizes: string }) => i.sizes);
    expect(sizes).toContain('192x192');
    expect(sizes).toContain('512x512');
    expect(manifest.icons.some((i: { purpose?: string }) => i.purpose === 'maskable')).toBe(true);
    /* relative, so it works from a domain root or a project subpath alike */
    expect(manifest.start_url.startsWith('http')).toBe(false);
  });

  test('keeps playing in airplane mode once it has been opened', async ({ page, context }) => {
    const watch = watchPage(page);
    /* the reading section open, so Word Builder's tile is on the screen */
    await seed(page, { 'home-open': ['reading'] });
    await page.goto('/');
    /* let the service worker install and precache */
    await page.waitForFunction(() => navigator.serviceWorker?.controller !== null, null, { timeout: 20_000 })
      .catch(() => undefined);
    await page.evaluate(() => navigator.serviceWorker?.ready);
    await page.waitForTimeout(1500);
    const tiles = await page.locator('.tiles .tile-link').count();
    expect(tiles).toBeGreaterThan(20);

    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('.tiles .tile-link')).toHaveCount(tiles);

    /* and a game still works, fonts and all */
    await page.locator('.tile-link[data-game="word-builder"]').click();
    await expect(page.locator('.rack .tile').first()).toBeVisible();
    await page.locator('.rack .tile').first().click();
    await expect(page.locator('.verdict')).toContainText(/real word|silly word/);

    /* each game's code is its own file, fetched when it is first opened, so
       every one of them has to have been cached for the car */
    for (const { path } of GAMES) {
      await page.goto(`/#/${path}`);
      await expect(page.locator('.topbar h1'), path).toBeVisible();
    }
    await openGame(page, 'grown-ups');
    await expect(page.locator('.topbar h1')).toBeVisible();

    /* the photographs of the coins come from the cache too */
    await openGame(page, 'ice-cream-van');
    await page.getByRole('button', { name: '▶ Start' }).click();
    const coin = page.locator('img.iv-photo').first();
    await expect(coin).toBeVisible({ timeout: 8000 });
    expect(await coin.evaluate((n) => (n as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);

    await context.setOffline(false);
    noProblems(watch);
  });

  test('hands a recording over in pieces, the only way Safari will play it', async ({ page }) => {
    /* Safari asks for an <audio> file a range at a time ("bytes=0-1" first)
       and refuses to play one answered whole. The precache answers whole, so
       with the worker in charge every recording on the iPad fell back to the
       device voice. Chromium plays either, so this is checked at the worker */
    await page.goto('/');
    /* installed (everything precached), then in charge from the next load */
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.reload();
    await page.waitForFunction(() => navigator.serviceWorker?.controller != null, null, { timeout: 20_000 });
    const clip = await page.evaluate(async () => {
      const list: string[] = await (await fetch('./audio/clips.json')).json();
      return `./audio/${list[0]}.mp3`;
    });
    const piece = await page.evaluate(async (url) => {
      const res = await fetch(url, { headers: { Range: 'bytes=0-1' } });
      return { status: res.status, range: res.headers.get('content-range'), bytes: (await res.arrayBuffer()).byteLength };
    }, clip);
    expect(piece.status).toBe(206);
    expect(piece.range).toMatch(/^bytes 0-1\/\d+$/);
    expect(piece.bytes).toBe(2);
    /* and asked for whole, it comes whole */
    const whole = await page.evaluate(async (url) => {
      const res = await fetch(url);
      return { status: res.status, bytes: (await res.arrayBuffer()).byteLength };
    }, clip);
    expect(whole.status).toBe(200);
    expect(whole.bytes).toBeGreaterThan(1000);
    /* the sound effects and the sounds on their own are recordings too */
    const sfx = await page.evaluate(async () => {
      const res = await fetch('./audio/sfx/goal.mp3', { headers: { Range: 'bytes=0-1' } });
      return res.status;
    });
    expect(sfx).toBe(206);
  });

  test('downloads the recorded words only as they are first heard, and keeps them for offline', async ({ page, context }) => {
    await page.goto('/');
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.reload();
    await page.waitForFunction(() => navigator.serviceWorker?.controller != null, null, { timeout: 20_000 });
    /* the app, the sound effects and the sounds on their own are installed; not one word */
    const installed = await page.evaluate(async () => {
      const urls: string[] = [];
      for (const name of await caches.keys()) {
        if (!name.includes('precache')) continue;
        for (const r of await (await caches.open(name)).keys()) urls.push(r.url);
      }
      return urls;
    });
    expect(installed.some((u) => /\/audio\/sfx\/[a-z]+\.mp3/.test(u))).toBe(true);
    expect(installed.some((u) => /\/audio\/sounds\/[^/]+\.mp3/.test(u))).toBe(true);
    expect(installed.filter((u) => /\/audio\/[0-9a-z]+\.mp3/.test(u))).toEqual([]);
    /* a word heard is saved */
    const [heard, never] = await page.evaluate(async () => {
      const list: string[] = await (await fetch('./audio/clips.json')).json();
      return [`./audio/${list[0]}.mp3`, `./audio/${list[1]}.mp3`];
    });
    expect(await page.evaluate(async (url) => (await fetch(url, { headers: { Range: 'bytes=0-1' } })).status, heard)).toBe(206);
    expect(await page.evaluate(async (url) => !!(await (await caches.open('sor-words-v1')).match(new URL(url, location.href).href)), heard)).toBe(true);
    /* with no signal, the word heard still comes, whole or in pieces; the other cannot */
    await context.setOffline(true);
    const offline = await page.evaluate(async ([a, b]) => ({
      heard: (await fetch(a)).status,
      piece: (await fetch(a, { headers: { Range: 'bytes=0-1' } })).status,
      never: await fetch(b).then(() => 'came', () => 'not there'),
    }), [heard, never]);
    expect(offline).toEqual({ heard: 200, piece: 206, never: 'not there' });
    await context.setOffline(false);
  });

  test('tells the browser to refuse any other origin, whatever the code asks', async ({ page }) => {
    const errors: string[] = [];
    const external: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('request', (r) => { if (!r.url().startsWith('http://localhost:4173')) external.push(r.url()); });
    await page.goto('/');
    const policy = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
    expect(policy).toContain("default-src 'self'");
    expect(policy).toContain("connect-src 'self'");
    /* a request elsewhere is stopped by the browser before it is sent */
    const outcome = await page.evaluate(() => fetch('https://example.com/').then(() => 'sent', () => 'refused'));
    expect(outcome).toBe('refused');
    expect(external).toEqual([]);
    expect(errors.some((e) => /Content Security Policy/i.test(e))).toBe(true);
  });

  test('asks the network for nothing but itself', async ({ page }) => {
    const watch = watchPage(page);
    await page.goto('/');
    for (const { path } of GAMES) {
      await page.goto('/#/' + path);
      await page.waitForTimeout(250);
    }
    noProblems(watch);
  });
});

test.describe('tapping', () => {
  test('quick taps are taps, not a double-tap zoom, and the drag areas still drag', async ({ page }) => {
    await openGame(page, 'jump-line');
    const touch = (selector: string) => page.locator(selector).first().evaluate((n) => getComputedStyle(n).touchAction);
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).touchAction)).toBe('manipulation');
    expect(await touch('.topbar button')).toBe('manipulation');
    await openGame(page, 'sound-sort');
    expect(await touch('.bin')).toBe('manipulation');
    /* the card he drags still keeps every gesture for itself */
    expect(await touch('.hand')).toBe('none');
  });
});

test.describe('speech', () => {
  /* these choose among the device's voices, so nothing is recorded */
  test.beforeEach(async ({ page }) => { await noRecordings(page); });

  test('never inherits the device language and prefers an Australian voice', async ({ page }) => {
    await page.addInitScript(() => {
      /* a device set to Portuguese, with an Australian English voice available */
      const voices = [
        { name: 'Luciana', lang: 'pt-BR', localService: true, default: true, voiceURI: 'pt' },
        { name: 'Karen', lang: 'en-AU', localService: true, default: false, voiceURI: 'au' },
        { name: 'Daniel', lang: 'en-GB', localService: true, default: false, voiceURI: 'gb' },
      ];
      const spoken: { text: string; lang: string; voice: string }[] = [];
      (window as unknown as { __spoken: unknown }).__spoken = spoken;
      /* the real utterance rejects a plain object as a voice, so stub it too */
      class FakeUtterance {
        text: string; lang = ''; rate = 1; pitch = 1;
        voice: { name: string; lang: string } | null = null;
        onend: (() => void) | null = null;
        onerror: (() => void) | null = null;
        constructor(text: string) { this.text = text; }
      }
      Object.defineProperty(window, 'SpeechSynthesisUtterance', { configurable: true, value: FakeUtterance });
      Object.defineProperty(window, 'speechSynthesis', {
        configurable: true,
        value: {
          getVoices: () => voices,
          speak: (u: SpeechSynthesisUtterance) => spoken.push({ text: u.text, lang: u.lang, voice: u.voice?.name ?? '' }),
          cancel: () => undefined,
          addEventListener: () => undefined,
        },
      });
    });

    await openGame(page, 'word-builder');
    await page.locator('.rack .tile').first().click();
    const spoken = await page.evaluate(() => (window as unknown as { __spoken: { text: string; lang: string; voice: string }[] }).__spoken);
    const real = spoken.filter((s) => s.text);
    expect(real.length).toBeGreaterThan(0);
    expect(real[real.length - 1].lang).toBe('en-AU');
    expect(real[real.length - 1].voice).toBe('Karen');
  });

  test('picks the enhanced voice over the compact one of the same name', async ({ page }) => {
    await page.addInitScript(() => {
      /* exactly what an iPad looks like once a better Karen is downloaded:
         two voices with the same name, told apart only by their identifier */
      const voices = [
        { name: 'Karen', lang: 'en-AU', localService: true, default: true, voiceURI: 'com.apple.voice.compact.en-AU.Karen' },
        { name: 'Karen', lang: 'en-AU', localService: true, default: false, voiceURI: 'com.apple.voice.enhanced.en-AU.Karen' },
        { name: 'Daniel', lang: 'en-GB', localService: true, default: false, voiceURI: 'com.apple.voice.premium.en-GB.Daniel' },
      ];
      const spoken: { text: string; lang: string; voice: string }[] = [];
      (window as unknown as { __spoken: unknown }).__spoken = spoken;
      class FakeUtterance {
        text: string; lang = ''; rate = 1; pitch = 1;
        voice: { name: string; lang: string; voiceURI: string } | null = null;
        onend: (() => void) | null = null;
        onerror: (() => void) | null = null;
        constructor(text: string) { this.text = text; }
      }
      Object.defineProperty(window, 'SpeechSynthesisUtterance', { configurable: true, value: FakeUtterance });
      Object.defineProperty(window, 'speechSynthesis', {
        configurable: true,
        value: {
          getVoices: () => voices,
          speak: (u: { text: string; lang: string; voice?: { voiceURI: string } }) =>
            spoken.push({ text: u.text, lang: u.lang, voice: u.voice?.voiceURI ?? '' }),
          cancel: () => undefined,
          addEventListener: () => undefined,
        },
      });
    });

    await openGame(page, 'word-builder');
    await page.locator('.rack .tile').first().click();
    const spoken = await page.evaluate(() => (window as unknown as { __spoken: { voice: string }[] }).__spoken);
    const last = spoken.filter((s) => s.voice).pop();
    /* enhanced Karen beats compact Karen, and Australian beats a premium Brit */
    expect(last?.voice).toBe('com.apple.voice.enhanced.en-AU.Karen');
  });

  test('finds the downloaded voice that iOS only reveals after the first tap', async ({ page }) => {
    await page.addInitScript(() => {
      /* iOS hides enhanced and premium voices from getVoices() until speech has
         been started inside a real gesture, and fires nothing to announce it */
      const hidden = { name: 'Karen', lang: 'en-AU', localService: true, default: false, voiceURI: 'com.apple.voice.enhanced.en-AU.Karen' };
      const shown = [{ name: 'Karen', lang: 'en-AU', localService: true, default: true, voiceURI: 'com.apple.voice.compact.en-AU.Karen' }];
      let spokenOnce = false;
      class FakeUtterance {
        text: string; lang = ''; rate = 1; pitch = 1;
        voice: { voiceURI: string } | null = null;
        onend: (() => void) | null = null;
        onerror: (() => void) | null = null;
        constructor(text: string) { this.text = text; }
      }
      Object.defineProperty(window, 'SpeechSynthesisUtterance', { configurable: true, value: FakeUtterance });
      Object.defineProperty(window, 'speechSynthesis', {
        configurable: true,
        value: {
          getVoices: () => (spokenOnce ? [...shown, hidden] : shown),
          speak: () => { spokenOnce = true; },
          cancel: () => undefined,
          addEventListener: () => undefined,
        },
      });
    });

    await openGame(page, 'grown-ups');
    const picker = page.getByLabel('Which voice reads the words');
    /* before any tap only the preinstalled voice is on offer */
    await expect(picker.locator('option')).toHaveCount(2);

    /* the first tap unlocks speech, and the list has to be read again */
    await page.getByRole('button', { name: 'Back to the games' }).click();
    await page.goBack();
    await expect(picker.locator('option')).toHaveCount(3, { timeout: 10_000 });
    const options = await picker.locator('option').allTextContents();
    expect(options.join(' | ')).toContain('enhanced, clearer');
  });

  test('lists a repeated voice once', async ({ page }) => {
    await page.addInitScript(() => {
      /* an iPad really does offer the same Samantha twice */
      const voices = [
        { name: 'Karen', lang: 'en-AU', localService: true, default: true, voiceURI: 'com.apple.voice.compact.en-AU.Karen' },
        { name: 'Samantha', lang: 'en-US', localService: true, default: false, voiceURI: 'com.apple.voice.compact.en-US.Samantha' },
        { name: 'Samantha', lang: 'en-US', localService: true, default: false, voiceURI: 'com.apple.ttsbundle.Samantha-compact' },
      ];
      Object.defineProperty(window, 'speechSynthesis', {
        configurable: true,
        value: {
          getVoices: () => voices,
          speak: () => undefined,
          cancel: () => undefined,
          addEventListener: () => undefined,
        },
      });
    });
    await openGame(page, 'grown-ups');
    const options = await page.getByLabel('Which voice reads the words').locator('option').allTextContents();
    /* "Best available" plus Karen plus one Samantha */
    expect(options).toHaveLength(3);
    expect(options.filter((o) => o.includes('Samantha'))).toHaveLength(1);
  });

  test('the diagnostics screen prints the identifier each tier is read from', async ({ page }) => {
    await page.addInitScript(() => {
      const voices = [
        { name: 'Karen', lang: 'en-AU', localService: true, default: true, voiceURI: 'com.apple.voice.compact.en-AU.Karen' },
        { name: 'Albert', lang: 'en-US', localService: true, default: false, voiceURI: 'com.apple.speech.synthesis.voice.Albert' },
      ];
      Object.defineProperty(window, 'speechSynthesis', {
        configurable: true,
        value: {
          getVoices: () => voices,
          speak: () => undefined,
          cancel: () => undefined,
          addEventListener: () => undefined,
        },
      });
    });
    await openGame(page, 'voices');
    await expect(page.locator('.wrap')).toContainText('2 English voices');
    /* the identifier is the whole point of the screen */
    await expect(page.locator('.wrap')).toContainText('com.apple.voice.compact.en-AU.Karen');
    await expect(page.locator('.wrap')).toContainText('read as: compact');
    await expect(page.locator('.wrap')).toContainText('read as: novelty');
    /* duplicates are NOT collapsed here — this screen shows the raw truth */
    await expect(page.locator('.wrap')).toContainText('com.apple.speech.synthesis.voice.Albert');
  });

  test('the diagnostics screen lists the Portuguese voices too, and marks the one each language uses', async ({ page }) => {
    await page.addInitScript(() => {
      const voices = [
        { name: 'Karen', lang: 'en-AU', localService: true, default: true, voiceURI: 'com.apple.voice.compact.en-AU.Karen' },
        { name: 'Daniel', lang: 'en-GB', localService: true, default: false, voiceURI: 'com.apple.voice.enhanced.en-GB.Daniel' },
        { name: 'Luciana', lang: 'pt-BR', localService: true, default: false, voiceURI: 'com.apple.voice.compact.pt-BR.Luciana' },
        { name: 'Luciana', lang: 'pt-BR', localService: true, default: false, voiceURI: 'com.apple.voice.enhanced.pt-BR.Luciana' },
      ];
      Object.defineProperty(window, 'speechSynthesis', {
        configurable: true,
        value: { getVoices: () => voices, speak: () => undefined, cancel: () => undefined, addEventListener: () => undefined },
      });
    });
    await openGame(page, 'voices');
    await expect(page.locator('.wrap')).toContainText('2 English voices');
    await expect(page.locator('.wrap')).toContainText('2 Portuguese voices');
    const using = page.locator('[data-using="1"]');
    await expect(using).toHaveCount(2);
    /* the Australian accent wins for English, the best tier for Portuguese */
    await expect(using.nth(0)).toContainText('com.apple.voice.compact.en-AU.Karen');
    await expect(using.nth(1)).toContainText('com.apple.voice.enhanced.pt-BR.Luciana');
  });

  test('a super-compact voice never passes for the compact one of the same name', async ({ page }) => {
    await page.addInitScript(() => {
      /* straight off the iPad: one Samantha in each of these two tiers. The
         cut-down one ends in the word "compact", so a substring check called
         them the same voice and quietly dropped one of them. */
      const voices = [
        { name: 'Karen', lang: 'en-AU', localService: true, default: true, voiceURI: 'com.apple.voice.compact.en-AU.Karen' },
        { name: 'Samantha', lang: 'en-US', localService: true, default: false, voiceURI: 'com.apple.voice.super-compact.en-US.Samantha' },
        { name: 'Samantha', lang: 'en-US', localService: true, default: false, voiceURI: 'com.apple.voice.compact.en-US.Samantha' },
      ];
      Object.defineProperty(window, 'speechSynthesis', {
        configurable: true,
        value: {
          getVoices: () => voices,
          speak: () => undefined,
          cancel: () => undefined,
          addEventListener: () => undefined,
        },
      });
    });
    await openGame(page, 'voices');
    await expect(page.locator('.wrap')).toContainText('read as: super-compact');

    await openGame(page, 'grown-ups');
    const options = await page.getByLabel('Which voice reads the words').locator('option').allTextContents();
    const samanthas = options.filter((o) => o.includes('Samantha'));
    /* both survive, and the parent can tell which is which */
    expect(samanthas).toHaveLength(2);
    expect(samanthas.filter((o) => o.includes('lower detail'))).toHaveLength(1);
    /* the better one is offered first */
    expect(samanthas[0]).not.toContain('lower detail');
  });

  test('the diagnostics screen stays out of the way but still opens', async ({ page }) => {
    await page.addInitScript(() => {
      const voices = [
        { name: 'Karen', lang: 'en-AU', localService: true, default: true, voiceURI: 'com.apple.voice.super-compact.en-AU.Karen' },
      ];
      Object.defineProperty(window, 'speechSynthesis', {
        configurable: true,
        value: {
          getVoices: () => voices,
          speak: () => undefined,
          cancel: () => undefined,
          addEventListener: () => undefined,
        },
      });
    });
    /* Nothing on the home screen points at it — the question it was built to
       answer is answered, so a child has no route in. It is still there for
       a device that behaves differently, opened by URL in Safari. */
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'Which voices?' })).toHaveCount(0);

    await openGame(page, 'voices');
    await expect(page.locator('.wrap')).toContainText('offered to this page');
    await expect(page.locator('.wrap')).toContainText('com.apple.voice.super-compact.en-AU.Karen');
  });

  test('does not send a parent after a download that cannot help', async ({ page }) => {
    await page.addInitScript(() => {
      const voices = [
        { name: 'Karen', lang: 'en-AU', localService: true, default: true, voiceURI: 'com.apple.voice.super-compact.en-AU.Karen' },
      ];
      Object.defineProperty(window, 'speechSynthesis', {
        configurable: true,
        value: {
          getVoices: () => voices,
          speak: () => undefined,
          cancel: () => undefined,
          addEventListener: () => undefined,
        },
      });
    });
    await openGame(page, 'grown-ups');
    /* An iPad with three Karens installed still offers this page one, so the
       hint must not read as an errand: no path to follow, no promise. It may
       still name Settings, to say what a download there can and cannot do. */
    await expect(page.locator('.sound')).not.toContainText('Spoken Content');
    await expect(page.locator('.sound')).toContainText('Enhanced and Premium versions never do');
  });

  test('each diagnostics row speaks in its own voice', async ({ page }) => {
    await page.addInitScript(() => {
      const voices = [
        { name: 'Karen', lang: 'en-AU', localService: true, default: true, voiceURI: 'com.apple.voice.compact.en-AU.Karen' },
        { name: 'Albert', lang: 'en-US', localService: false, default: false, voiceURI: 'com.apple.speech.synthesis.voice.Albert' },
      ];
      const spoken: { voice: string }[] = [];
      (window as unknown as { __spoken: unknown }).__spoken = spoken;
      class FakeUtterance {
        text: string; lang = ''; rate = 1; pitch = 1;
        voice: { voiceURI: string } | null = null;
        onend: (() => void) | null = null;
        onerror: (() => void) | null = null;
        constructor(text: string) { this.text = text; }
      }
      Object.defineProperty(window, 'SpeechSynthesisUtterance', { configurable: true, value: FakeUtterance });
      Object.defineProperty(window, 'speechSynthesis', {
        configurable: true,
        value: {
          getVoices: () => voices,
          speak: (u: { voice?: { voiceURI: string } }) => spoken.push({ voice: u.voice?.voiceURI ?? '' }),
          cancel: () => undefined,
          addEventListener: () => undefined,
        },
      });
    });
    await openGame(page, 'voices');
    /* the second row is the one the app would never choose on its own, which
       is exactly why its button has to speak as itself */
    await page.locator('.paper').nth(1).getByRole('button', { name: 'Hear it' }).click();
    const spoken = await page.evaluate(() => (window as unknown as { __spoken: { voice: string }[] }).__spoken);
    expect(spoken.pop()?.voice).toBe('com.apple.speech.synthesis.voice.Albert');
  });

  test('never picks a retro or novelty voice over the ordinary one', async ({ page }) => {
    await page.addInitScript(() => {
      /* what an iPad really lists: the Siri-family compact voice alongside the
         Eloquence set and a novelty voice, none of which carry a tier marker */
      const voices = [
        { name: 'Grandma', lang: 'en-AU', localService: true, default: false, voiceURI: 'com.apple.eloquence.en-AU.Grandma' },
        { name: 'Zarvox', lang: 'en-AU', localService: true, default: false, voiceURI: 'com.apple.speech.synthesis.voice.Zarvox' },
        { name: 'Karen', lang: 'en-AU', localService: true, default: true, voiceURI: 'com.apple.voice.compact.en-AU.Karen' },
      ];
      const spoken: { voice: string }[] = [];
      (window as unknown as { __spoken: unknown }).__spoken = spoken;
      class FakeUtterance {
        text: string; lang = ''; rate = 1; pitch = 1;
        voice: { voiceURI: string } | null = null;
        onend: (() => void) | null = null;
        onerror: (() => void) | null = null;
        constructor(text: string) { this.text = text; }
      }
      Object.defineProperty(window, 'SpeechSynthesisUtterance', { configurable: true, value: FakeUtterance });
      Object.defineProperty(window, 'speechSynthesis', {
        configurable: true,
        value: {
          getVoices: () => voices,
          speak: (u: { voice?: { voiceURI: string } }) => spoken.push({ voice: u.voice?.voiceURI ?? '' }),
          cancel: () => undefined,
          addEventListener: () => undefined,
        },
      });
    });

    await openGame(page, 'word-builder');
    await page.locator('.rack .tile').first().click();
    const spoken = await page.evaluate(() => (window as unknown as { __spoken: { voice: string }[] }).__spoken);
    expect(spoken.filter((s) => s.voice).pop()?.voice).toBe('com.apple.voice.compact.en-AU.Karen');
  });

  test('still offers to find a better voice when only retro ones sit alongside compact', async ({ page }) => {
    await page.addInitScript(() => {
      const voices = [
        { name: 'Karen', lang: 'en-AU', localService: true, default: true, voiceURI: 'com.apple.voice.compact.en-AU.Karen' },
        { name: 'Reed', lang: 'en-AU', localService: true, default: false, voiceURI: 'com.apple.eloquence.en-AU.Reed' },
      ];
      Object.defineProperty(window, 'speechSynthesis', {
        configurable: true,
        value: {
          getVoices: () => voices,
          speak: () => undefined,
          cancel: () => undefined,
          addEventListener: () => undefined,
        },
      });
    });
    await openGame(page, 'grown-ups');
    /* an Eloquence voice in the list must not be mistaken for "already better" */
    await expect(page.locator('.sound .tag', { hasText: 'Enhanced and Premium versions never do' })).toBeVisible();
    const options = await page.getByLabel('Which voice reads the words').locator('option').allTextContents();
    expect(options.join(' | ')).toContain('Karen (en-AU) — standard');
    expect(options.join(' | ')).toContain('Reed (en-AU) — retro, robotic');
  });

  test('offers every installed English voice, and says better ones cannot be had', async ({ page }) => {
    await page.addInitScript(() => {
      const voices = [
        { name: 'Karen', lang: 'en-AU', localService: true, default: true, voiceURI: 'com.apple.voice.compact.en-AU.Karen' },
        { name: 'Daniel', lang: 'en-GB', localService: true, default: false, voiceURI: 'com.apple.voice.compact.en-GB.Daniel' },
      ];
      Object.defineProperty(window, 'speechSynthesis', {
        configurable: true,
        value: {
          getVoices: () => voices,
          speak: () => undefined,
          cancel: () => undefined,
          addEventListener: () => undefined,
        },
      });
    });
    await openGame(page, 'grown-ups');
    const options = await page.getByLabel('Which voice reads the words').locator('option').allTextContents();
    expect(options.join(' | ')).toContain('Karen (en-AU)');
    expect(options.join(' | ')).toContain('Daniel (en-GB)');
    /* nothing a web page does can install a voice, so it explains where to */
    await expect(page.locator('.sound .tag', { hasText: 'Enhanced and Premium versions never do' })).toBeVisible();
  });

  test('survives a browser where touching speechSynthesis throws', async ({ page }) => {
    const watch = watchPage(page);
    await page.addInitScript(() => {
      Object.defineProperty(window, 'speechSynthesis', {
        configurable: true,
        get() { throw new Error('speech is not available here'); },
      });
    });
    await openGame(page, 'real-or-silly');
    await expect(page.locator('.theword')).toBeVisible();
    await page.locator('.ans.real').click();
    await expect(page.locator('.verdict')).not.toHaveClass(/idle/);
    /* the prototype's unattributed "Script error." came from exactly this */
    noProblems(watch);
  });
});

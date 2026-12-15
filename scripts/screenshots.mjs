// Takes the README's feature screenshots from the running app (npm run dev) into docs/images/.
//
//   SHOT_LOGIN=you SHOT_PASSWORD=... npm run screenshots
//
// Signs in with an account you choose (use one with a few memories, moods and letters so the pages
// aren't empty, and at least one letter draft) and only looks: the memory editor opens as "new",
// which saves nothing until you type, and the letter editor opens the first draft without editing it.
// The one change it makes: it switches the island's look to Forest for a few shots, then puts back
// whichever look the account had.
// Optional: BASE_URL (default http://localhost:5173).
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:5173';
const { SHOT_LOGIN, SHOT_PASSWORD } = process.env;
const OUT = new URL('../docs/images/', import.meta.url);

if (!SHOT_LOGIN || !SHOT_PASSWORD) {
  console.error('Set SHOT_LOGIN and SHOT_PASSWORD to the account to photograph.');
  process.exit(1);
}

const DESKTOP = { width: 1280, height: 860 };
const PHONE = { width: 390, height: 844 };

// [file name, path, viewport, optional step after the page loads]
const SHOTS = [
  ['island', '/', DESKTOP],
  ['island-phone', '/', PHONE],
  ['study', '/journal', DESKTOP],
  ['entry-editor', '/journal/new', DESKTOP],
  ['garden', '/calendar', DESKTOP],
  ['paint-shed', '/moods', DESKTOP],
  ['tower', '/letters', DESKTOP],
  ['letter-editor', '/letters#write', DESKTOP, (page) => page.locator('.draft-tray__item').first().click({ timeout: 5000 })],
  ['phone-booth', '/calls', DESKTOP],
  ['jar', '/jar', DESKTOP, async (page) => {
    await page.getByRole('button', { name: 'Pick one' }).click();
    await page.getByRole('button', { name: 'Pick another' }).waitFor({ timeout: 8000 });
  }],
  ['settings-profile', '/settings', DESKTOP],
];

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch();

async function settle(page) {
  await page.waitForLoadState('networkidle');
  // Fonts, the tile sheet and the island canvas draw a moment after the data arrives.
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(600);
}

try {
  const context = await browser.newContext({ viewport: DESKTOP, reducedMotion: 'reduce' });
  const page = await context.newPage();

  await page.goto(`${BASE_URL}/login`);
  await settle(page);
  await page.screenshot({ path: fileURLToPath(new URL('sign-in.png', OUT)) });

  await page.getByLabel('Username or email').fill(SHOT_LOGIN);
  await page.getByLabel('Password', { exact: true }).fill(SHOT_PASSWORD);
  await page.getByRole('button', { name: /sign in/i }).click();
  await page.waitForURL((url) => !url.pathname.startsWith('/login'));
  if (new URL(page.url()).pathname === '/welcome') {
    console.error('This account is still on the first-visit screen. Pick a companion in the app first.');
    process.exit(1);
  }

  for (const [name, path, viewport, then] of SHOTS) {
    await page.setViewportSize(viewport);
    await page.goto(`${BASE_URL}${path}`);
    await settle(page);
    if (then) {
      try {
        await then(page);
        await settle(page);
      } catch {
        console.warn(`Skipped docs/images/${name}.png: nothing to open (does the account have a letter draft?)`);
        continue;
      }
    }
    await page.screenshot({ path: fileURLToPath(new URL(`${name}.png`, OUT)) });
    console.log(`docs/images/${name}.png`);
  }

  // The Forest look: the picker in Settings, then the island and a room in green.
  await page.setViewportSize(DESKTOP);
  await page.goto(`${BASE_URL}/settings#look`);
  await settle(page);
  const look = page.locator('#look');
  const wasForest = await look.getByRole('radio', { name: /Forest/ }).isChecked();
  const pickLook = async (name) => {
    await look.getByRole('radio', { name }).check();
    await settle(page);
  };
  await pickLook(/Forest/);
  await look.screenshot({ path: fileURLToPath(new URL('settings-look.png', OUT)) });
  console.log('docs/images/settings-look.png');
  for (const [name, path] of [['island-forest', '/'], ['study-forest', '/journal']]) {
    await page.goto(`${BASE_URL}${path}`);
    await settle(page);
    await page.screenshot({ path: fileURLToPath(new URL(`${name}.png`, OUT)) });
    console.log(`docs/images/${name}.png`);
  }
  if (!wasForest) {
    await page.goto(`${BASE_URL}/settings#look`);
    await settle(page);
    await pickLook(/Garden/);
  }
} finally {
  await browser.close();
}

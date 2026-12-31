import { readFile } from 'node:fs/promises';
import { expect, type Locator, type Page } from '@playwright/test';
import { test } from './fixtures';

const button = (scope: Page | Locator, name: string) =>
  scope.getByRole('button', { name, exact: true });
const phraseAt = (page: Page, index: number) => page.locator('.phrase').nth(index);
const cell = (phrase: Locator, measure: number, note: number) =>
  phrase.locator('.measure').nth(measure).locator('.cell').nth(note);

async function newRhythm(page: Page, name: string, time: 3 | 4 = 4) {
  await page.goto('./');
  await button(page, 'New rhythm').click();
  await page.getByRole('textbox', { name: 'Name' }).fill(name);
  await page.getByLabel(`${time}-time`).check();
  await button(page, 'Create').click();
  await expect(page.getByRole('heading', { name })).toBeVisible();
}

async function addPhrases(page: Page, ...names: string[]) {
  for (const name of names) {
    await button(page, '+ Phrase').last().click();
    await page.getByLabel('Phrase name').last().fill(name);
  }
}

const names = (page: Page) =>
  page
    .getByLabel('Phrase name')
    .evaluateAll((all) => all.map((e) => (e as HTMLInputElement).value));

async function drag(page: Page, handle: Locator, target: Locator) {
  const from = (await handle.boundingBox())!;
  const to = (await target.boundingBox())!;
  await page.mouse.move(from.x + 20, from.y + 20);
  await page.mouse.down();
  await page.mouse.move(from.x + 30, from.y + 30);
  await page.mouse.move(to.x + 60, to.y + to.height / 2, { steps: 5 });
  await expect(page.locator('.drop-line')).toBeVisible();
  await page.mouse.up();
}

async function download(page: Page, click: () => Promise<void>) {
  const waiting = page.waitForEvent('download');
  await click();
  const file = await waiting;
  return { name: file.suggestedFilename(), data: await readFile((await file.path())!) };
}

/** Uses plain downloads: the share sheet cannot be automated. */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true });
  });
});

test('writes notes with every tool and keeps them after a reload', async ({ page }) => {
  await newRhythm(page, 'Kuku');
  await addPhrases(page, 'Call');
  const phrase = phraseAt(page, 0);
  await expect(phrase.locator('.cell')).toHaveCount(16);

  for (let i = 0; i < 3; i++) await cell(phrase, 0, 0).click();
  await cell(phrase, 0, 1).click();
  await button(page, 'Accent').click();
  for (let i = 0; i < 4; i++) await cell(phrase, 0, 0).click();
  await button(page, 'Color').click();
  await cell(phrase, 0, 0).click();
  await button(page, 'Stamp').click();
  await button(page, 'Bass').click();
  await button(page, 'X flam').click();
  await cell(phrase, 3, 3).click();
  await button(page, 'More').click();
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();

  await page.reload();
  await expect(phraseAt(page, 0).locator('.times')).toHaveText('×2');
  for (const label of [
    'Measure 1 note 1: slap, muted, red',
    'Measure 1 note 2: tone',
    'Measure 4 note 4: bass, slap flam',
  ]) {
    await expect(page.getByLabel(label, { exact: true })).toBeVisible();
  }
});

test('changes nothing in Read mode', async ({ page }) => {
  await newRhythm(page, 'Kuku');
  await addPhrases(page, 'Call');
  await button(page, 'Read').click();
  await cell(phraseAt(page, 0), 0, 0).click();
  await expect(page.getByLabel('Measure 1 note 1: rest')).toBeVisible();
  await expect(page.locator('main button, main input')).toHaveCount(0);
});

test('saves the last edit when leaving straight away', async ({ page }) => {
  await newRhythm(page, 'Kuku', 3);
  await addPhrases(page, 'Call');
  await expect(phraseAt(page, 0).locator('.cell')).toHaveCount(12);
  await cell(phraseAt(page, 0), 2, 2).click();
  await button(page, '‹ Rhythms').click();
  await page.getByRole('button', { name: /^Kuku/ }).click();
  await expect(page.getByLabel('Measure 3 note 3: tone')).toBeVisible();
});

test('undoes and redoes', async ({ page }) => {
  await newRhythm(page, 'Kuku');
  await addPhrases(page, 'Call');
  await button(page, 'Undo').click();
  expect(await names(page)).toEqual(['']);
  await button(page, 'Undo').click();
  expect(await names(page)).toEqual([]);
  await button(page, 'Redo').click();
  await button(page, 'Redo').click();
  expect(await names(page)).toEqual(['Call']);
});

test('groups, nests, ungroups and deletes', async ({ page }) => {
  await newRhythm(page, 'Kuku');
  await addPhrases(page, 'A', 'B', 'C');
  await page.getByLabel('Select A').check();
  await page.getByLabel('Select C').check();
  await expect(button(page, 'Group')).toBeDisabled();
  await page.getByLabel('Select A').uncheck();
  await page.getByLabel('Select B').check();
  await button(page, 'Group').click();
  await page.getByLabel('Select A').check();
  await button(page, 'Group').click(); // A and the group.
  await expect(page.locator('.group .group .phrase')).toHaveCount(2);
  await button(page, 'Read').click();
  await expect(page.locator('.group > .times')).toHaveText(['×2', '×2']);
  await button(page, 'Edit').click();
  await page.getByLabel('Select Group').first().check();
  await button(page, 'Ungroup').click();
  await expect(page.locator('.group')).toHaveCount(1);
  await page.getByLabel('Select Group').check();
  await button(page, 'Delete').click();
  expect(await names(page)).toEqual(['A']);
});

test('copies phrases between rhythms of the same time only', async ({ page }) => {
  await newRhythm(page, 'Three', 3);
  await newRhythm(page, 'Other');
  await button(page, '‹ Rhythms').click();
  await page.getByRole('button', { name: /^Other/ }).click();
  await button(page, 'Edit').click();
  await addPhrases(page, 'A', 'B');
  await page.getByLabel('Select A').check();
  await button(page, 'Copy').click();
  await button(page, 'Paste').click();
  expect(await names(page)).toEqual(['A', 'A', 'B']);
  await cell(phraseAt(page, 1), 0, 0).click(); // The copy is independent.
  await expect(page.getByLabel('Measure 1 note 1: tone')).toHaveCount(1);
  await button(page, '‹ Rhythms').click();
  await page.getByRole('button', { name: /^Three/ }).click();
  await button(page, 'Edit').click();
  await expect(button(page, 'Paste')).toBeDisabled();
});

test('drags phrases within a list, into a group and to another section', async ({ page }) => {
  await newRhythm(page, 'Kuku');
  await addPhrases(page, 'A', 'B', 'C');
  const gap = (index: number) =>
    page.locator('.section').first().locator('> .items').locator(`> .gap, > div > .gap`).nth(index);
  const handle = (name: string) => page.getByLabel(`Drag to move ${name}`, { exact: true });

  await drag(page, handle('A'), gap(2));
  expect(await names(page)).toEqual(['B', 'A', 'C']);

  await page.getByLabel('Select C').check();
  await button(page, 'Group').click();
  await drag(page, handle('B'), page.locator('.group .gap').first());
  expect(await names(page)).toEqual(['A', 'B', 'C']);
  await expect(page.locator('.group .phrase')).toHaveCount(2);

  await button(page, '+ Section').click();
  await page.getByLabel('Section name').last().fill('Outro');
  await page.locator('.section').last().scrollIntoViewIfNeeded();
  await drag(page, handle('C'), page.locator('.section').last().locator('.gap').first());
  await expect(page.locator('.section').last().locator('.phrase')).toHaveCount(1);

  await drag(page, handle('Outro'), page.locator('[data-gap="section"]').first());
  await expect(page.getByLabel('Section name').first()).toHaveValue('Outro');
  expect(await names(page)).toEqual(['C', 'A', 'B']);
});

test('manages the list, and restores an exported rhythm', async ({ page }) => {
  await newRhythm(page, 'Kuku');
  await addPhrases(page, 'Call');
  await cell(phraseAt(page, 0), 0, 0).click();
  await button(page, '‹ Rhythms').click();
  const row = (name: string) =>
    page.getByRole('listitem').filter({ has: page.getByText(name, { exact: true }) });

  await button(row('Kuku'), 'Copy').click();
  await button(row('Kuku copy'), 'Rename').click();
  await page.getByRole('textbox', { name: 'Name' }).fill('Djolé');
  await button(page.getByRole('dialog'), 'Rename').click();
  await expect(row('Djolé')).toContainText('Created');

  const all = await download(page, () => button(page, 'Export all').click());
  expect(JSON.parse(all.data.toString()).rhythms).toHaveLength(2);

  await button(row('Kuku'), 'Export').click();
  const one = await download(page, () => page.getByRole('button', { name: /^Data file/ }).click());
  expect(one.name).toBe('Kuku.json');

  await button(row('Kuku'), 'Delete').click();
  await button(page.getByRole('dialog'), 'Delete').click();
  await expect(row('Kuku')).toHaveCount(0);

  const upload = (buffer: Buffer) =>
    page
      .getByLabel('Import file')
      .setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer });
  await upload(one.data);
  await expect(row('Kuku')).toBeVisible();
  const again = await (async () => {
    await button(row('Kuku'), 'Export').click();
    return download(page, () => page.getByRole('button', { name: /^Data file/ }).click());
  })();
  expect(JSON.parse(again.data.toString()).rhythms).toEqual(
    JSON.parse(one.data.toString()).rhythms,
  );

  await upload(one.data); // Already present, so it is added beside the original.
  await expect(row('Kuku (imported)')).toBeVisible();
  await upload(Buffer.from('not a rhythm'));
  await expect(page.getByText('This file is not a rhythm export.')).toBeVisible();
  await expect(page.getByRole('listitem')).toHaveCount(3);
});

test('exports a PDF in both orientations', async ({ page }) => {
  await newRhythm(page, 'Kuku');
  await addPhrases(page, 'Call');
  for (const orientation of ['portrait', 'landscape']) {
    await button(page, 'Export').click();
    const { name, data } = await download(page, () =>
      button(page, `PDF, US Letter ${orientation}`).click(),
    );
    expect(name).toBe('Kuku.pdf');
    expect(data.subarray(0, 5).toString()).toBe('%PDF-');
  }
});

test('works offline after the first visit', async ({ page, context, browserName }) => {
  test.skip(browserName === 'webkit', 'Playwright cannot take WebKit offline with a worker');
  await newRhythm(page, 'Kuku');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await page.reload();
  await context.setOffline(true);
  await page.goto('./');
  await page.getByRole('button', { name: /^Kuku/ }).click();
  await button(page, 'Export').click();
  const { data } = await download(page, () => button(page, 'PDF, US Letter portrait').click());
  expect(data.subarray(0, 5).toString()).toBe('%PDF-');
});

test('saves and imports in browsers without createWritable', async ({ page }) => {
  await page.addInitScript(() => {
    delete (FileSystemFileHandle.prototype as Partial<FileSystemFileHandle>).createWritable;
  });
  await newRhythm(page, 'Kuku');
  await addPhrases(page, 'A name long enough to shrink later');
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  await page.getByLabel('Phrase name').fill('Call');
  await button(page, '‹ Rhythms').click();
  const all = await download(page, () => button(page, 'Export all').click());
  const { rhythms } = JSON.parse(all.data.toString());
  expect(rhythms[0].sections[0].items[0].name).toBe('Call');

  await button(page, 'Delete').click();
  await button(page.getByRole('dialog'), 'Delete').click();
  await expect(page.getByRole('listitem')).toHaveCount(0);
  // What the failed import left behind: an empty file with the rhythm's id.
  await page.evaluate(async (id) => {
    const folder = await (await navigator.storage.getDirectory()).getDirectoryHandle('rhythms');
    await folder.getFileHandle(`${id}.json`, { create: true });
  }, rhythms[0].id);
  await page.reload();
  await expect(page.getByText('No rhythms yet.')).toBeVisible();
  await page
    .getByLabel('Import file')
    .setInputFiles({ name: 'all.json', mimeType: 'application/json', buffer: all.data });
  await expect(page.getByText('Imported 1 rhythm.')).toBeVisible();
  await expect(page.getByText('Kuku', { exact: true })).toBeVisible();
  await expect(page.getByText('could not be read')).toHaveCount(0);
});

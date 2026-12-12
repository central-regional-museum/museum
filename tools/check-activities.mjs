import fs from 'node:fs/promises';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const collection = JSON.parse(await fs.readFile(new URL('../collection.json', import.meta.url), 'utf8'));
const context = {window: {}, URL};
vm.createContext(context);
for (const file of ['collection-core.js', 'passport-rules.js']) {
  vm.runInContext(await fs.readFile(new URL('../' + file, import.meta.url), 'utf8'), context);
}
const {settings, exhibits} = collection;
const published = exhibits.filter(item => item.published !== false);
assert.deepEqual(Array.from(context.window.MuseumCore.validate(settings, exhibits).errors), []);
assert(published.every(item => item.question !== 'Which object are you exploring?'), 'Published objects need story-based questions.');
assert(published.every(item => item.mysteryClue?.trim()), 'Every published object must be eligible for Mystery Match.');
assert.equal(new Set(published.map(item => item.mysteryClue.trim())).size, published.length, 'Mystery clues must identify different objects.');

// A collection refresh must keep earned stamps and an existing assigned trail complete.
const {inventory, check} = context.window.PassportRules;
const before = inventory(settings, exhibits);
const recovery = {
  format: 'museum-recovery', version: 1, collectionId: settings.collectionId,
  values: {answered: before.assigned.length ? before.assigned : published.map(item => item.id), 'special-stamps': before.required},
};
assert(check(settings, exhibits, recovery).coreComplete);
const expanded = [...exhibits, {...published[0], id: 'future-activity-check', inventoryId: undefined}];
const after = check(settings, expanded, recovery);
assert(after.coreComplete, 'Adding an optional exhibit must not reopen a completed assigned passport.');
assert.equal(after.earned.length, recovery.values.answered.length);
assert.equal(after.retired.length, 0);
assert.equal(after.total, before.total + 1);
assert(after.missing.some(item => item.id === 'future-activity-check'));
console.log(`PASS: ${published.length} published quizzes and unique mystery clues; saved stamps and assigned passport completion survive new exhibits.`);

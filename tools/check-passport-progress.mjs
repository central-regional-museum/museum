import fs from 'node:fs/promises';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const {settings, exhibits} = JSON.parse(await fs.readFile(new URL('../collection.json', import.meta.url), 'utf8'));
const context = {window: {}};
vm.createContext(context);
vm.runInContext(await fs.readFile(new URL('../passport-rules.js', import.meta.url), 'utf8'), context);
const rules = context.window.PassportRules;
const inventory = rules.inventory(settings, exhibits);
const extras = inventory.active.filter(item => !inventory.assigned.includes(item.id));
const saved = (answered, specials = [], options = settings, items = exhibits) => rules.check(options, items, {
  format: 'museum-recovery', version: 1, collectionId: options.collectionId,
  values: {answered, 'special-stamps': specials},
});

// Reproduce the misleading 13-stamp case: eleven extras plus two assigned objects.
const earned = [...extras.map(item => item.id), ...inventory.assigned.slice(0, 2)];
const progress = saved(earned);
assert.equal(progress.earned.length, earned.length);
assert.equal(progress.artifactProgress, 2);
assert.equal(progress.extraEarned.length, extras.length);
assert.equal(progress.extraTotal, extras.length);
assert.equal(progress.nextArtifact.id, inventory.assigned[2]);
assert.equal(progress.artifactGoal, false);
assert.equal(progress.coreComplete, false);
assert.deepEqual(earned, [...extras.map(item => item.id), ...inventory.assigned.slice(0, 2)], 'Reading progress must not change saved stamps.');

const onlyExtras = saved(extras.map(item => item.id));
assert.equal(onlyExtras.artifactProgress, 0);
assert.equal(onlyExtras.nextArtifact.id, inventory.assigned[0]);
const complete = saved(inventory.assigned, Array.from(rules.required));
assert.equal(complete.artifactProgress, inventory.goal);
assert.equal(complete.extraEarned.length, 0);
assert.equal(complete.nextArtifact, null);
assert(complete.coreComplete);
const all = saved(inventory.active.map(item => item.id), Array.from(rules.required));
assert.equal(all.artifactProgress, inventory.goal);
assert.equal(all.extraEarned.length, extras.length);
assert.equal(all.artifactProgress + all.required.length - all.missingSpecial.length, all.goal + all.required.length);
const duplicate = saved([...earned, ...earned, 'retired-object']);
assert.equal(duplicate.artifactProgress, 2);
assert.equal(duplicate.extraEarned.length, extras.length);

// Museums without an assigned trail still use the existing flexible stamp goal.
const flexibleSettings = {...settings, requiredExhibitIds: []};
const flexible = saved(inventory.active.slice(0, 13).map(item => item.id), [], flexibleSettings);
assert.equal(flexible.goal, 12);
assert.equal(flexible.artifactProgress, 12);
assert.equal(flexible.extraEarned.length, 1);
assert.equal(flexible.nextArtifact, null);
assert.equal(saved([], [], flexibleSettings, []).nextArtifact, null);
console.log('PASS: required progress excludes extra discoveries; next assigned object, saved stamps, completed passports and flexible goals remain correct.');

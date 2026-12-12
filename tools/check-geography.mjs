import fs from 'node:fs/promises';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const source = await fs.readFile(new URL('../journey-games.js', import.meta.url), 'utf8');
const context = {module: {exports: {}}};
vm.createContext(context);
vm.runInContext(source, context);
const {questionsFor, makeDeck} = context.module.exports;
const {exhibits} = JSON.parse(await fs.readFile(new URL('../collection.json', import.meta.url), 'utf8'));
const published = exhibits.filter(e => e.published !== false);
const questions = questionsFor(exhibits);
assert.equal(questions.length, published.length, 'Every current published exhibit has a gallery clue');
assert.deepEqual([...questions.map(q => q[2])].sort(), published.map(e => e.id).sort());
assert(questions.every(q => q[0].includes('Which museum gallery')));
assert(questions.find(q => q[2] === '4001')[0].includes('Hawaii'), 'Use the label origin, without recasting gallery assignments as continents');

let seed = 714;
function random() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
const seen = new Set();
for (let i = 0; i < 500; i++) {
  const deck = makeDeck(exhibits, random);
  assert.equal(deck.length, 5);
  assert.equal(new Set(deck.map(q => q[1])).size, 5, 'A round visits different available galleries before repeating one');
  assert.equal(new Set(deck.map(q => q[2])).size, 5);
  deck.forEach(q => seen.add(q[2]));
}
assert.equal(seen.size, published.length, 'All published objects can appear across rounds');
const one = [{id: 'one', title: 'One object', gallery: 'africa', origin: 'See exhibit story'}];
assert.equal(makeDeck(one, random).length, 1);
assert(!questionsFor(one)[0][0].includes('See exhibit story'));
assert.equal(questionsFor([...one, {...one[0], id: 'draft', published: false}, {...one[0], id: 'unknown', gallery: 'missing'}]).length, 1);
assert.equal(makeDeck([], random).length, 0);
assert.equal(makeDeck(undefined, random).length, 0);
const singleGallery = Array.from({length: 8}, (_, i) => ({...one[0], id: 'item-' + i}));
assert.equal(makeDeck(singleGallery, random).length, 5);

// An empty live collection must show a useful message without earning a leaf.
const nodes = [];
class Node {
  constructor(tag) { this.tag = tag; this.children = []; this.selectors = new Map(); nodes.push(this); }
  querySelector(selector) { if (!this.selectors.has(selector)) this.selectors.set(selector, new Node(selector)); return this.selectors.get(selector); }
  append(...children) { this.children.push(...children); }
  after() {}
  replaceChildren() { this.children = []; }
  addEventListener() {}
  showModal() {}
}
const main = new Node('main');
let writes = 0;
const browser = {
  window: {MUSEUM_SETTINGS: {collectionId: 'test'}, EXHIBITS: []},
  document: {head: new Node('head'), body: new Node('body'), createElement: tag => new Node(tag), getElementById: () => null, querySelector: () => main},
  MutationObserver: class { observe() {} },
  localStorage: {getItem: () => null, setItem: () => writes++}
};
vm.createContext(browser);
vm.runInContext(source, browser);
nodes.find(n => n.id === 'journey-play').querySelector('#play-geography').onclick();
const dialog = nodes.find(n => n.tag === 'dialog');
assert(dialog.querySelector('.game-content').innerHTML.includes('Gallery clues are on the way'));
assert.equal(writes, 0, 'No leaf or other progress is recorded for an empty deck');
console.log('PASS: every published object is eligible; gallery-balanced five-round decks; drafts and unknown galleries excluded; zero/one-object collections handled safely.');

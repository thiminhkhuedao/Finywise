import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// src/logic.js est écrit en ES modules pour l'app (Metro). Pour que le test marche
// sur toutes les versions de Node (18+), on le charge via une URL data: au lieu
// d'activer un réglage dépendant de la version.
const source = readFileSync(fileURLToPath(new URL('../src/logic.js', import.meta.url)), 'utf8');
const { addDays, dayDiff, periodKey, dueRecurring, computeStreak, evaluateChallenge } =
  await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));

const exp = (date, amount, extra = {}) => ({ id: date + amount, type: 'expense', date, amount, ...extra });

test('addDays et dayDiff gèrent les fins de mois et d\'année', () => {
  assert.equal(addDays('2026-11-30', 1), '2026-12-01');
  assert.equal(addDays('2026-01-01', -1), '2025-12-31');
  assert.equal(dayDiff('2026-11-20', '2026-11-25'), 5);
});

test('periodKey : mensuel, annuel, hebdomadaire (semaine ISO)', () => {
  assert.equal(periodKey('monthly', '2026-11-25'), '2026-11');
  assert.equal(periodKey('yearly', '2026-11-25'), '2026');
  assert.equal(periodKey('weekly', '2026-11-25'), '2026-W48');
  assert.equal(periodKey('weekly', '2026-11-23'), '2026-W48'); 
  assert.equal(periodKey('weekly', '2026-11-29'), '2026-W48'); 
  assert.equal(periodKey('weekly', '2026-11-30'), '2026-W49');
  assert.equal(periodKey('weekly', '2026-01-01'), '2026-W01');
  assert.equal(periodKey('weekly', '2027-01-01'), '2026-W53'); // appartient à l'année ISO précédente
});

test('dueRecurring ne renvoie que les dépenses de la période non appliquées', () => {
  const list = [
    { id: 'a', frequency: 'monthly', lastApplied: null },
    { id: 'b', frequency: 'monthly', lastApplied: '2026-11' },
    { id: 'c', frequency: 'monthly', lastApplied: '2026-10' },
    { id: 'd', frequency: 'weekly', lastApplied: '2026-W48' },
    { id: 'e', frequency: 'yearly', lastApplied: '2025' },
  ];
  const due = dueRecurring(list, '2026-11-25').map((r) => r.id);
  assert.deepEqual(due, ['a', 'c', 'e']);
});

test('série : 0 sans transaction', () => {
  assert.equal(computeStreak({ transactions: [], income: 900, todayStr: '2026-11-25' }), 0);
});

test('série : compte les jours consécutifs sous le budget quotidien', () => {
  const transactions = [
    exp('2026-11-21', 10),
    exp('2026-11-22', 25),
    exp('2026-11-23', 80), // dépasse : casse la série
    exp('2026-11-24', 5),
  ];
  assert.equal(computeStreak({ transactions, income: 900, todayStr: '2026-11-25' }), 2); // 24 et 25
});

test('série : si aujourd\'hui dépasse le budget, elle retombe à 0', () => {
  const transactions = [exp('2026-11-24', 5), exp('2026-11-25', 100)];
  assert.equal(computeStreak({ transactions, income: 900, todayStr: '2026-11-25' }), 0);
});

test('série : les dépenses récurrentes ne cassent pas la série', () => {
  const transactions = [exp('2026-11-24', 5), exp('2026-11-25', 500, { recurring: true })];
  assert.equal(computeStreak({ transactions, income: 900, todayStr: '2026-11-25' }), 2);
});

test('série : ne compte pas les jours avant la première transaction', () => {
  const transactions = [exp('2026-11-24', 5)];
  assert.equal(computeStreak({ transactions, income: 900, todayStr: '2026-11-25' }), 2);
});

test('série : utilise la somme des budgets alloués quand elle existe', () => {
  const budgets = [{ allocated: 200 }, { allocated: 100 }];
  const transactions = [exp('2026-11-24', 15), exp('2026-11-25', 5)];
  assert.equal(computeStreak({ transactions, budgets, income: 900, todayStr: '2026-11-25' }), 1);
});

const ctx = (over = {}) => ({
  startDate: '2026-11-20',
  todayStr: '2026-11-23',
  transactions: [],
  income: 1000,
  budgets: [{ allocated: 600 }],
  ...over,
});

test('défi sans dépense : réussi si rien n\'est dépensé pendant la durée', () => {
  const r = evaluateChallenge({ days: 3, kind: 'nospend' }, ctx());
  assert.deepEqual(r, { daysIn: 3, progress: 100, failed: false, done: true });
});

test('défi sans dépense : échoue dès qu\'une dépense est enregistrée', () => {
  const r = evaluateChallenge({ days: 3, kind: 'nospend' }, ctx({ transactions: [exp('2026-11-21', 4)] }));
  assert.equal(r.failed, true);
  assert.equal(r.done, false);
});

test('défi sans dépense : une dépense récurrente ou antérieure au défi est ignorée', () => {
  const transactions = [exp('2026-11-21', 500, { recurring: true }), exp('2026-11-19', 30)];
  const r = evaluateChallenge({ days: 3, kind: 'nospend' }, ctx({ transactions }));
  assert.equal(r.failed, false);
});

test('défi épargner 10 % : échoue si les dépenses dépassent 90 % du revenu', () => {
  const ch = { days: 30, kind: 'income90' };
  const ok = evaluateChallenge(ch, ctx({ todayStr: '2026-12-20', transactions: [exp('2026-11-25', 800)] }));
  assert.equal(ok.failed, false);
  assert.equal(ok.done, true);
  const ko = evaluateChallenge(ch, ctx({ transactions: [exp('2026-11-21', 950)] }));
  assert.equal(ko.failed, true);
});

test('défi rester dans le budget : compare aux budgets alloués', () => {
  const ch = { days: 30, kind: 'budget' };
  const ko = evaluateChallenge(ch, ctx({ transactions: [exp('2026-11-21', 650)] }));
  assert.equal(ko.failed, true);
  const ok = evaluateChallenge(ch, ctx({ transactions: [exp('2026-11-21', 550)] }));
  assert.equal(ok.failed, false);
});

test('défi déclaratif : seule la durée compte, progression plafonnée à 100', () => {
  const r = evaluateChallenge({ days: 5, kind: 'time' }, ctx({ todayStr: '2026-12-31' }));
  assert.equal(r.progress, 100);
  assert.equal(r.done, true);
});

// Logique pure (sans React ni stockage) : facile à tester avec `npm test`.
// Les dates sont des chaînes ISO "YYYY-MM-DD", comme dans state.js (today()).

const DAY_MS = 24 * 60 * 60 * 1000;

function toUtc(dateStr) {
  return Date.parse(dateStr + 'T00:00:00Z');
}

export function addDays(dateStr, n) {
  return new Date(toUtc(dateStr) + n * DAY_MS).toISOString().slice(0, 10);
}

export function dayDiff(fromStr, toStr) {
  return Math.round((toUtc(toStr) - toUtc(fromStr)) / DAY_MS);
}

// Semaine ISO : "2026-W48". L'année est celle du jeudi de la semaine.
function isoWeekKey(dateStr) {
  const d = new Date(toUtc(dateStr));
  const dayNr = (d.getUTCDay() + 6) % 7; // lundi = 0
  d.setUTCDate(d.getUTCDate() - dayNr + 3); // jeudi de cette semaine
  const isoYear = d.getUTCFullYear();
  const jan4 = new Date(Date.UTC(isoYear, 0, 4));
  const jan4Nr = (jan4.getUTCDay() + 6) % 7;
  const week1Thursday = new Date(jan4.getTime() + (3 - jan4Nr) * DAY_MS);
  const week = 1 + Math.round((d.getTime() - week1Thursday.getTime()) / (7 * DAY_MS));
  return isoYear + '-W' + String(week).padStart(2, '0');
}

// Identifiant de la période en cours pour une fréquence donnée.
export function periodKey(frequency, dateStr) {
  if (frequency === 'weekly') return isoWeekKey(dateStr);
  if (frequency === 'yearly') return dateStr.slice(0, 4);
  return dateStr.slice(0, 7); // monthly (par défaut)
}

// Dépenses récurrentes pas encore appliquées pour la période en cours.
export function dueRecurring(recurringExpenses = [], todayStr) {
  return recurringExpenses.filter(
    (r) => r.lastApplied !== periodKey(r.frequency, todayStr)
  );
}

// Série de jours consécutifs (jusqu'à aujourd'hui) sous le budget quotidien.
// - Budget quotidien = (somme des budgets alloués, sinon le revenu) / 30.
// - Les dépenses récurrentes (loyer, abonnements) ne comptent pas : ce sont des
//   charges fixes, pas des choix du jour.
// - On ne compte pas les jours d'avant la première transaction.
export function computeStreak({ transactions = [], budgets = [], income = 0, todayStr }) {
  const dates = transactions.map((t) => t.date).filter(Boolean).sort();
  if (!dates.length) return 0;
  const start = dates[0];

  const allocated = budgets.reduce((s, b) => s + (b.allocated || 0), 0);
  const allowance = (allocated > 0 ? allocated : income) / 30;

  const spentByDay = {};
  transactions
    .filter((t) => t.type === 'expense' && !t.recurring)
    .forEach((t) => {
      spentByDay[t.date] = (spentByDay[t.date] || 0) + t.amount;
    });

  let streak = 0;
  let day = todayStr;
  while (day >= start) {
    if ((spentByDay[day] || 0) > allowance + 1e-9) break;
    streak += 1;
    day = addDays(day, -1);
  }
  return streak;
}

const sumAmounts = (list) => list.reduce((s, t) => s + t.amount, 0);

// Évalue un défi à partir des vraies transactions faites depuis son début.
// kind : 'nospend'  aucune dépense hors charges récurrentes
//        'income90' dépenses totales <= 90 % du revenu (= épargner 10 %)
//        'budget'   dépenses totales <= somme des budgets alloués
//        'time'     déclaratif : seule la durée compte
export function evaluateChallenge(challenge, { startDate, todayStr, transactions = [], income = 0, budgets = [] }) {
  const daysIn = Math.max(0, dayDiff(startDate, todayStr));
  const since = transactions.filter((t) => t.type === 'expense' && t.date >= startDate);

  let failed = false;
  if (challenge.kind === 'nospend') {
    failed = since.some((t) => !t.recurring);
  } else if (challenge.kind === 'income90') {
    failed = income > 0 && sumAmounts(since) > income * 0.9;
  } else if (challenge.kind === 'budget') {
    const cap = budgets.reduce((s, b) => s + (b.allocated || 0), 0);
    failed = cap > 0 && sumAmounts(since) > cap;
  }

  const progress = Math.min(100, Math.round((daysIn / challenge.days) * 100));
  return { daysIn, progress, failed, done: !failed && daysIn >= challenge.days };
}

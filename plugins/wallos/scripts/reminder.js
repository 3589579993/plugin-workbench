'use strict';
// 到期提醒的判断：提前 N 天提醒一次，当天再提醒一次，同一期不重复

const VERB = { pay: 'is charged', expire: 'expires', cancel: 'cancel' };

function dayKey(d) {
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
const daysLeft = (date, today) => Math.round((Date.parse(date + 'T00:00:00Z') - Date.parse(today + 'T00:00:00Z')) / 864e5);
const keyOf = (i, left) => [i.id, i.kind, i.date, left === 0 ? 'day' : 'early'].join('|');

/** sent: { key → 提醒日期 } */
function pick(items, sent, today) {
  return items.map(i => ({ ...i, left: daysLeft(i.date, today) }))
    .filter(i => i.left >= 0 && i.left <= Math.max(0, i.before) && !Object.hasOwn(sent, keyOf(i, i.left)))
    .sort((a, b) => a.left - b.left);
}

function line(i) {
  const when = i.left === 0 ? 'today' : i.left === 1 ? 'tomorrow' : 'in ' + i.left + ' days';
  return i.kind === 'cancel' ? `${i.name}: ${VERB.cancel} ${when}` : `${i.name} ${VERB[i.kind]} ${when} (${i.price})`;
}

function message(todo) {
  if (todo.length === 1) return { title: 'Subscription reminder', body: line(todo[0]) };
  const shown = todo.slice(0, 5).map(line);
  if (todo.length > 5) shown.push(`${todo.length - 5} more; open Wallos to see them`);
  return { title: `${todo.length} subscriptions are due soon`, body: shown.join('\n') };
}

function remember(sent, todo, today) {
  const next = {};
  for (const [k, d] of Object.entries(sent)) if (daysLeft(today, d) < 400) next[k] = d;
  for (const i of todo) next[keyOf(i, i.left)] = today;
  return next;
}

module.exports = { dayKey, pick, message, remember };

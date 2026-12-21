// What the form knows, without the page. The bot puts the player's recent weeks in the address, after the #, which
// browsers don't send to the server. This page stores nothing and knows no names.

const DAY = 86400000;
const addDays = (date, days) => new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);
const todayInSingapore = (now) => new Date(now + 8 * 3600000).toISOString().slice(0, 10);
const weekOf = (date) => addDays(date, -((new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7));
const dayText = (date) => {
  const [, day, month] = new Date(`${date}T00:00:00Z`).toUTCString().split(' ');
  return `${new Date(`${date}T00:00:00Z`).toUTCString().slice(0, 3)} ${Number(day)} ${month}`;
};

/** "14 to 20 Dec", or "28 Dec to 3 Jan" */
function weekText(week) {
  const [, day, month] = dayText(week).split(' ');
  const [, lastDay, lastMonth] = dayText(addDays(week, 6)).split(' ');
  return `${day}${month === lastMonth ? '' : ` ${month}`} to ${lastDay} ${lastMonth}`;
}

/** Telegram adds its own values behind the bot's, after a ? or &. Null when the address has no state. */
function readState(hash) {
  try {
    const [code] = hash.replace(/^#/, '').split(/[?&]/);
    return JSON.parse(atob(code.replace(/-/g, '+').replace(/_/g, '/')));
  } catch {
    return null;
  }
}

/** The weeks that can be changed today, newest first, each with one list of marks per activity. */
function openWeeks(state, now) {
  const current = weekOf(todayInSingapore(now));
  return Array.from({ length: state.grace + 1 }, (_, i) => addDays(current, -7 * i))
    .filter((week) => week >= state.first)
    .map((week) => ({
      week,
      off: state.off.includes(week),
      // A captain can ask for fewer than usual. A button from before that has no `needed`.
      marks: state.activities.map(([, usual], a) => Array.from({ length: state.needed?.[week]?.[a] ?? usual }, (_, slot) => state.weeks[week]?.[a]?.[slot] || '')),
    }));
}

const daysSoFar = (week, now) =>
  Array.from({ length: 7 }, (_, i) => addDays(week, 6 - i)).filter((date) => date <= todayInSingapore(now));

/** What Save sends: only the weeks that changed. Null when nothing did. */
function changes(before, after) {
  const changed = after.filter(({ marks }, i) => JSON.stringify(marks) !== JSON.stringify(before[i].marks));
  return changed.length === 0 ? null : JSON.stringify({ weeks: Object.fromEntries(changed.map(({ week, marks }) => [week, marks])) });
}

/** "Tue 5 Jan, 7:30 pm" */
function sessionText({ date, start }) {
  const [hour, minute] = start.split(':').map(Number);
  return `${dayText(date)}, ${hour % 12 || 12}${minute ? `:${String(minute).padStart(2, '0')}` : ''} ${hour < 12 ? 'am' : 'pm'}`;
}

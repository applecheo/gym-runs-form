// What the training form knows, without the page. The bot puts the open sessions, the player's answers and their
// away dates in the address, after the #.

const CANT = "Can't come";
const OTHERS = 'Others';
const ANSWERS = ['Coming', 'Coming, but late', 'MC'];
const sessionStart = ({ date, start }) => Date.parse(`${date}T${start}:00+08:00`);

/** "Tue 5 Jan, 7:30 pm" */
function sessionText({ date, start }) {
  const [hour, minute] = start.split(':').map(Number);
  return `${dayText(date)}, ${hour % 12 || 12}${minute ? `:${String(minute).padStart(2, '0')}` : ''} ${hour < 12 ? 'am' : 'pm'}`;
}

const periodText = ({ from, to }) => (from === to ? dayText(from) : `${dayText(from)} to ${dayText(to)}`);
const isLate = (session, now) => now >= sessionStart(session) - DAY;

/** Everything on the page. Sessions that have started since the bot sent the button are left out. */
function openTraining(state, now) {
  return {
    sessions: state.sessions
      .map(([date, start, answer, reason, note]) => ({ date, start, answer, reason, note }))
      .filter((session) => sessionStart(session) > now),
    away: state.away.map(([from, to, reason, note]) => ({ from, to, reason, note, removed: false })),
    adding: { from: '', to: '', reason: '', note: '' },
  };
}

const isAdding = ({ adding }) => Object.values(adding).some((value) => value !== '');
const changedSessions = (before, after) => after.sessions.filter((session, i) => JSON.stringify(session) !== JSON.stringify(before.sessions[i]));
const hasChanges = (before, after) => changedSessions(before, after).length > 0 || after.away.some(({ removed }) => removed) || isAdding(after);

/** What's still missing: where it is, and what to say. Undefined when it can be saved. */
function problemIn(before, after) {
  const unexplained = changedSessions(before, after).find(({ reason, note }) => reason === OTHERS && !note.trim());
  if (unexplained) return { tab: 0, text: `${dayText(unexplained.date)}: type your reason.` };
  const { from, to, reason, note } = after.adding;
  if (!isAdding(after)) return undefined;
  if (!from || !to || !reason) return { tab: 1, text: 'Pick the first day, the last day and a reason.' };
  if (to < from) return { tab: 1, text: 'The last day is before the first day.' };
  return reason === OTHERS && !note.trim() ? { tab: 1, text: 'Type your reason.' } : undefined;
}

/** What Save sends: only what changed. */
function trainingData(before, after) {
  return JSON.stringify({
    answers: Object.fromEntries(changedSessions(before, after).map(({ date, answer, reason, note }) => [date, [answer, reason, note]])),
    add: isAdding(after) ? [after.adding].map(({ from, to, reason, note }) => [from, to, reason, reason === OTHERS ? note : '']) : [],
    remove: after.away.filter(({ removed }) => removed).map(({ from, to }) => [from, to]),
  });
}

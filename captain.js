// What the captain's form knows, without the page. The bot puts the team in the address, after the #. Names come
// once, and marks and answers as numbers, to keep the address short.

const MARK_NAMES = { Yes: 'Present', No: 'Absent' };
const markName = (word) => MARK_NAMES[word] || word;
const ANSWER_NAMES = ['Not answered', 'Coming', 'Coming, but late', 'MC', "Can't come"];
// These never take a note.
const PLAIN_MARKS = ['Yes', 'No', 'MC', 'Excused'];

function openCaptain(state) {
  // A button from before gym & runs weeks could be changed has no `activities`, and gets no such section.
  const { names, me, unlinked, words, check, sessions, activities = [], gym = [] } = state;
  return {
    check: check && {
      date: check[0],
      start: check[1],
      done: check[2] === 1,
      rows: names.map((name, i) => {
        const [mark, answer, late, note] = check[3][i];
        return { name, mark: words[mark] || '', note, answer: `${ANSWER_NAMES[answer]}${late ? ', late change' : ''}` };
      }),
    },
    sessions: sessions.map(([date, start, cancelled]) => ({ date, start, cancelled: cancelled === 1 })),
    addSession: { date: '', start: '' },
    gymWeeks: gym.map(([week, needed]) => ({ week, needed })),
    addGym: { week: '', needed: activities.map(([, usual]) => usual) },
    players: names.map((name, i) => ({ name, isLinked: !unlinked.includes(i), action: '' })).filter((_, i) => i !== me),
    addPlayer: '',
  };
}

/** The marks on offer: reasons no longer used only show where a player already has one. */
const marksFor = (state, mark) => state.words.filter((word, i) => word === mark || !state.old.includes(i));

const isSame = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const marksChanged = (before, after) => !isSame(before.check, after.check);
const othersChanged = (before, after) => !isSame({ ...before, check: null }, { ...after, check: null });

/** On the Check tab, Save also marks the session done, so it's ready as soon as the form opens. */
const canSave = (before, after, isChecking) =>
  othersChanged(before, after) || marksChanged(before, after) || Boolean(isChecking && after.check && !after.check.done);

/** What stops Save: the tab it's on, and what to say. */
function captainProblem(before, after, isChecking) {
  if (after.check && marksChanged(before, after) && !isChecking) return { tab: 0, text: 'You changed marks here. Save from this tab.' };
  const blank = isChecking && after.check ? after.check.rows.filter(({ mark }) => mark === '').map(({ name }) => name) : [];
  if (blank.length > 0) return { tab: 0, text: `No mark yet: ${blank.join(', ')}.` };
  const { date, start } = after.addSession;
  if (Boolean(date) !== Boolean(start)) return { tab: 1, text: 'Pick a date and a time for the new session.' };
  if (date && after.sessions.some((session) => session.date === date)) return { tab: 1, text: `${dayText(date)} already has a session. Change that one.` };
  if (after.sessions.some((session) => !session.start)) return { tab: 1, text: 'Pick a time for each session.' };
  const { week, needed } = after.addGym;
  return week && isSame(needed, before.addGym.needed) ? { tab: 1, text: `${weekText(week)}: change at least one number.` } : undefined;
}

/** What Save sends: only what changed, and the marks only from the Check tab. */
function captainData(before, after, isChecking) {
  const { check } = after;
  const isSavingMarks = isChecking && check && (!check.done || marksChanged(before, after));
  const named = (action) => after.players.filter((player) => player.action === action).map(({ name }) => name);
  return JSON.stringify({
    captain: {
      check: isSavingMarks
        ? { date: check.date, done: check.done, marks: check.rows.map(({ name, mark, note }) => (note && !PLAIN_MARKS.includes(mark) ? [name, mark, note] : [name, mark])) }
        : null,
      sessions: [
        ...after.sessions.filter((session, i) => !isSame(session, before.sessions[i])).map(({ date, start, cancelled }) => [date, start, cancelled ? 'Cancelled' : 'Open']),
        ...(after.addSession.date ? [[after.addSession.date, after.addSession.start, 'Open']] : []),
      ],
      gym: [...after.gymWeeks.filter((gymWeek, i) => !isSame(gymWeek, before.gymWeeks[i])), ...(after.addGym.week ? [after.addGym] : [])].map(({ week, needed }) => [week, needed]),
      add: after.addPlayer.trim() ? [after.addPlayer.trim()] : [],
      link: named('link'),
      remove: named('remove'),
    },
  });
}

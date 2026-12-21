(() => {
  const state = openPage('/check');
  if (!state) return;
  const before = openCaptain(state);
  const draft = structuredClone(before);
  const NEW_WEEKS = 26;
  let shown = 0;
  const isChecking = () => shown === 0;

  function draw() {
    drawTabs([['Check'], ['Sessions'], ['Players']], shown, (i) => {
      shown = i;
      draw();
      document.querySelector('main').scrollTop = 0;
    });
    at('message').textContent = isChecking() && !draft.check ? 'No session to check.' : '';
    at('rows').replaceChildren(...[checkRows, sessionRows, playerRows][shown]());
    changed();
  }

  function changed() {
    at('save').textContent = isChecking() && draft.check && !draft.check.done ? 'Save as done' : 'Save';
    allowSave(canSave(before, draft, isChecking()));
    // Opening the form to look isn't a change.
    if (!canSave(before, draft, false)) telegram?.disableClosingConfirmation?.();
  }

  function choice(label, options, value, pick) {
    const select = make('select');
    select.setAttribute('aria-label', label);
    select.append(...options.map(([text, data]) => new Option(text, data)));
    select.value = value;
    select.onchange = () => {
      pick(select.value);
      changed();
    };
    return select;
  }

  function input(type, value, set, props = {}) {
    const control = make('input', { type, value, ...props });
    control.oninput = () => {
      set(control.value);
      changed();
    };
    return control;
  }

  const person = (name, detail, ...controls) => make('div', { className: 'person' }, make('span', {}, name, make('small', { textContent: detail })), ...controls);

  function checkRows() {
    const { check } = draft;
    if (!check) return [];
    return [
      make('section', {}, make('h2', { textContent: `${sessionText(check)}${check.done ? ' (Done)' : ''}` }), make('p', { textContent: 'Another session? Send /check.' }), ...check.rows.map(markRow)),
    ];
  }

  function markRow(row) {
    const select = choice(
      `Mark for ${row.name}`,
      [...(row.mark ? [] : [['Pick a mark', '']]), ...marksFor(state, row.mark).map((word) => [markName(word), word])],
      row.mark,
      (mark) => {
        Object.assign(row, { mark, note: '' });
        const next = markRow(row);
        line.replaceWith(next);
        next.querySelector('select').focus();
      },
    );
    select.dataset.filled = row.mark ? 'true' : 'missing';
    const note = row.note || row.mark === 'Others' ? [field(`Note for ${row.name}`, input('text', row.note, (text) => (row.note = text), { maxLength: 100 }))] : [];
    const line = person(row.name, row.answer, select, ...note);
    return line;
  }

  function sessionRows() {
    const today = todayInSingapore(Date.now());
    const thisWeek = weekOf(today);
    const weeks = Array.from({ length: NEW_WEEKS }, (_, i) => addDays(thisWeek, 7 * i)).filter((week) => !draft.gymWeeks.some((other) => other.week === week));
    return [
      ...draft.sessions.map((session) =>
        make(
          'section',
          {},
          make('h2', { textContent: dayText(session.date) }),
          make(
            'div',
            { className: 'pair' },
            field('Starts', input('time', session.start, (start) => (session.start = start))),
            field('Status', choice(`Status of ${dayText(session.date)}`, [['On', ''], ['Cancelled', 'yes']], session.cancelled ? 'yes' : '', (value) => (session.cancelled = value === 'yes'))),
          ),
        ),
      ),
      make(
        'section',
        {},
        make('h2', { textContent: 'Add a session' }),
        make(
          'div',
          { className: 'pair' },
          field('Date', input('date', draft.addSession.date, (date) => (draft.addSession.date = date), { min: today, max: addDays(today, 365) })),
          field('Starts', input('time', draft.addSession.start, (start) => (draft.addSession.start = start))),
        ),
      ),
      ...(state.activities ? [gymWeekRows(weeks)] : []),
    ];
  }

  function gymWeekRows(weeks) {
    const usual = state.activities.map(([name, number]) => `${number} ${name}`).join(', ');
    const { addGym } = draft;
    const picker = choice('Change a week', [['None', ''], ...weeks.map((week) => [weekText(week), week])], addGym.week, (week) => {
      Object.assign(addGym, { week, needed: [...before.addGym.needed] });
      draw();
      at('pick-week').focus();
    });
    picker.id = 'pick-week';
    return make(
      'section',
      {},
      make('h2', { textContent: 'Gym & runs' }),
      make('p', { textContent: `Usually ${usual}. All 0 is a week off.` }),
      ...draft.gymWeeks.map((gymWeek) => make('div', {}, make('h3', { textContent: weekText(gymWeek.week) }), numbers(gymWeek))),
      field('Change a week', picker),
      ...(addGym.week ? [numbers(addGym)] : []),
    );
  }

  /** How many of each that week needs, up to the usual number. */
  function numbers({ week, needed }) {
    return make(
      'div',
      { className: 'pair' },
      ...state.activities.map(([name, usual], i) =>
        field(
          name,
          choice(`${name}, ${weekText(week)}`, Array.from({ length: usual + 1 }, (_, number) => [String(number), String(number)]), String(needed[i]), (number) => (needed[i] = Number(number))),
        ),
      ),
    );
  }

  function playerRows() {
    return [
      make(
        'section',
        {},
        make('h2', { textContent: 'Add a player' }),
        field('Name, as in HandballOS', input('text', draft.addPlayer, (name) => (draft.addPlayer = name), { maxLength: 60, autocomplete: 'off' })),
      ),
      make(
        'section',
        {},
        make('h2', { textContent: 'Team' }),
        make('p', { textContent: 'A new link stops the old one.' }),
        ...draft.players.map((player) =>
          person(
            player.name,
            player.isLinked ? 'Linked' : 'Not linked yet',
            choice(`Change ${player.name}`, [['No change', ''], ['New link', 'link'], ['Left the team', 'remove']], player.action, (action) => (player.action = action)),
          ),
        ),
      ),
    ];
  }

  at('save').onclick = () => {
    const problem = captainProblem(before, draft, isChecking());
    if (!problem) return send(captainData(before, draft, isChecking()));
    shown = problem.tab;
    draw();
    at('message').textContent = problem.text;
    document.querySelector('main').scrollTop = 0;
    return undefined;
  };
  draw();
})();

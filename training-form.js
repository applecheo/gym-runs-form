(() => {
  const state = openPage('/attendance');
  if (!state) return;
  const before = openTraining(state, Date.now());
  const draft = structuredClone(before);
  let shown = 0;

  function draw() {
    drawTabs([['Sessions'], ['Away']], shown, (i) => {
      shown = i;
      draw();
    });
    at('message').textContent = shown === 0 && draft.sessions.length === 0 ? 'No sessions to answer yet.' : '';
    at('rows').replaceChildren(...(shown === 0 ? draft.sessions.map(sessionRow) : awayRows()));
    changed();
  }

  function changed() {
    if (draft.sessions.length > 0 || shown === 1) at('message').textContent = '';
    allowSave(hasChanges(before, draft));
  }

  /** A labelled control that fills the width. */
  const field = (label, control) => make('label', {}, make('span', { textContent: label }), control);

  function noteField(target) {
    const input = make('input', { type: 'text', maxLength: 60, value: target.note });
    input.oninput = () => {
      target.note = input.value;
      changed();
    };
    return field('Your reason. Captains and coaches see this.', input);
  }

  function sessionRow(session) {
    const select = make('select');
    select.setAttribute('aria-label', sessionText(session));
    // An answer whose reason is no longer offered still shows.
    const reasons = [...new Set([...state.reasons, ...(session.reason ? [session.reason] : [])])];
    select.append(
      ...(session.answer ? [] : [new Option('Not answered', '')]),
      ...ANSWERS.map((answer) => new Option(answer, answer)),
      ...reasons.map((reason) => new Option(`${CANT}: ${reason}`, `${CANT}|${reason}`)),
    );
    select.value = session.answer === CANT ? `${CANT}|${session.reason}` : session.answer;
    select.dataset.filled = String(session.answer !== '');
    const note = make('div');
    const drawNote = () => note.replaceChildren(...(session.reason === OTHERS ? [noteField(session)] : []));
    select.onchange = () => {
      const [answer, reason = ''] = select.value.split('|');
      Object.assign(session, { answer, reason, note: '' });
      select.dataset.filled = String(answer !== '');
      drawNote();
      changed();
    };
    drawNote();
    const late = isLate(session, Date.now()) ? [make('p', { textContent: 'Under 24 hours: changes are marked late.' })] : [];
    return make('section', {}, make('h2', { textContent: sessionText(session) }), ...late, select, note);
  }

  function awayRows() {
    const periods = draft.away.map((period) => {
      const toggle = make('button', { type: 'button', textContent: period.removed ? 'Keep' : 'Remove' });
      toggle.setAttribute('aria-label', `${toggle.textContent} ${periodText(period)}`);
      toggle.onclick = () => {
        period.removed = !period.removed;
        draw();
      };
      const why = period.note ? `${period.reason}: ${period.note}` : period.reason;
      return make('div', { className: 'period' }, make('span', {}, make('strong', { textContent: periodText(period) }), make('br'), period.removed ? 'Will be removed' : why), toggle);
    });

    const { adding } = draft;
    const today = todayInSingapore(Date.now());
    const from = make('input', { type: 'date', min: today, max: addDays(today, 365), value: adding.from });
    const to = make('input', { type: 'date', min: adding.from || today, max: addDays(today, 365), value: adding.to });
    from.onchange = () => {
      adding.from = from.value;
      to.min = from.value || today;
      // One day away is the usual case, and a last day before the first is never right.
      if (adding.to < adding.from) adding.to = to.value = adding.from;
      changed();
    };
    to.onchange = () => {
      adding.to = to.value;
      changed();
    };
    const reason = make('select');
    reason.append(new Option('Pick a reason', ''), ...['MC', ...state.reasons].map((name) => new Option(name, name)));
    reason.value = adding.reason;
    const note = make('div');
    const drawNote = () => note.replaceChildren(...(adding.reason === OTHERS ? [noteField(adding)] : []));
    reason.onchange = () => {
      Object.assign(adding, { reason: reason.value, note: '' });
      drawNote();
      changed();
    };
    drawNote();
    return [
      ...periods,
      make('section', {}, make('h2', { textContent: 'Add days away' }), make('div', { className: 'pair' }, field('First day', from), field('Last day', to)), field('Reason', reason), note),
    ];
  }

  at('save').onclick = () => {
    const problem = problemIn(before, draft);
    if (!problem) return send(trainingData(before, draft));
    shown = problem.tab;
    draw();
    at('message').textContent = problem.text;
    return undefined;
  };
  draw();
})();

(() => {
  const telegram = window.Telegram?.WebApp;
  const at = (id) => document.getElementById(id);
  const make = (tag, props = {}, ...children) => {
    const element = Object.assign(document.createElement(tag), props);
    element.append(...children);
    return element;
  };
  const state = readState(location.hash);
  telegram?.ready();
  if (!state) {
    at('message').textContent = 'Close this and send /gym to open it again.';
    return;
  }

  const before = openWeeks(state, Date.now());
  const weeks = structuredClone(before);
  let shown = 0;
  if (weeks.length === 0) {
    at('message').textContent = `Starts on ${dayText(state.first)}.`;
    return;
  }

  function draw() {
    const { week, off, marks } = weeks[shown];
    at('weeks').replaceChildren(
      ...weeks.map((other, i) => {
        const tab = make('button', { type: 'button' }, make('strong', { textContent: ['This week', 'Last week'][i] || 'Earlier' }), weekText(other.week));
        tab.setAttribute('aria-pressed', String(i === shown));
        tab.onclick = () => {
          shown = i;
          draw();
          at('weeks').children[i].focus();
        };
        return tab;
      }),
    );
    at('message').textContent = off ? 'No gym & runs this week.' : '';
    at('rows').replaceChildren(...(off ? [] : state.activities.map(([name], a) => row(name, week, marks[a]))));
    drawRest();
    drawSave();
  }

  function row(name, week, marks) {
    const selects = marks.map((mark, slot) => {
      const select = make('select');
      select.setAttribute('aria-label', `${name} ${slot + 1}`);
      select.append(
        new Option(shown === 0 ? 'Not yet' : 'Not done', ''),
        ...daysSoFar(week, Date.now()).map((day) => new Option(dayText(day), day)),
        ...state.excuses.map((excuse) => new Option(excuse, excuse)),
      );
      select.value = mark;
      select.dataset.filled = String(mark !== '');
      select.onchange = () => {
        marks[slot] = select.value;
        select.dataset.filled = String(select.value !== '');
        drawRest();
        drawSave();
      };
      return select;
    });
    return make('section', {}, make('h2', { textContent: name }), make('div', {}, ...selects));
  }

  function drawRest() {
    const { off, marks } = weeks[shown];
    const anyLeft = !off && marks.flat().includes('');
    at('rest').replaceChildren(
      ...(anyLeft
        ? state.excuses.map((excuse) =>
            make('button', {
              type: 'button',
              textContent: `${excuse} for the rest`,
              onclick: () => {
                weeks[shown].marks = marks.map((slots) => slots.map((mark) => mark || excuse));
                draw();
                at('save').focus();
              },
            }),
          )
        : []),
    );
  }

  function drawSave() {
    const data = changes(before, weeks);
    at('save').disabled = data === null;
    if (data === null) telegram?.disableClosingConfirmation?.();
    else telegram?.enableClosingConfirmation?.();
  }

  at('save').onclick = () => {
    telegram?.disableClosingConfirmation?.();
    // Sends one message to the bot, and Telegram closes the form.
    telegram.sendData(changes(before, weeks));
  };
  draw();
})();

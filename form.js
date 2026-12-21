(() => {
  const state = openPage('/gym');
  if (!state) return;
  const before = openWeeks(state, Date.now());
  const weeks = structuredClone(before);
  let shown = 0;
  if (weeks.length === 0) {
    at('message').textContent = `Starts on ${dayText(state.first)}.`;
    return;
  }

  function draw() {
    const { week, off, marks } = weeks[shown];
    drawTabs(weeks.map((other, i) => [['This week', 'Last week'][i] || 'Earlier', weekText(other.week)]), shown, (i) => {
      shown = i;
      draw();
    });
    at('message').textContent = off ? 'No gym & runs this week.' : '';
    at('rows').replaceChildren(...(off ? [] : state.activities.flatMap(([name], a) => (marks[a].length > 0 ? [row(name, week, marks[a])] : []))));
    allowSave(changes(before, weeks) !== null);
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
        allowSave(changes(before, weeks) !== null);
      };
      return select;
    });
    return make('section', {}, make('h2', { textContent: name }), make('div', { className: 'pair' }, ...selects));
  }

  at('save').onclick = () => send(changes(before, weeks));
  draw();
})();

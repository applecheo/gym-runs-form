// What both forms share: the page's elements, Telegram's bar, and the Save button.

const telegram = window.Telegram?.WebApp;
const at = (id) => document.getElementById(id);

function make(tag, props = {}, ...children) {
  const element = Object.assign(document.createElement(tag), props);
  element.append(...children);
  return element;
}

/** The state the bot put in the address. Without it, the page says what to do and returns null. */
function openPage(command) {
  // Telegram's own bar and background, to match the page.
  telegram?.setHeaderColor?.('#EEF1F4');
  telegram?.setBackgroundColor?.('#EEF1F4');
  telegram?.ready();
  // It opens at half height otherwise. Scrolling the page also mustn't drag the form closed.
  telegram?.expand?.();
  if (telegram?.isVersionAtLeast?.('7.7')) telegram.disableVerticalSwipes();
  const state = readState(location.hash);
  if (!state) at('message').textContent = `Close this and send ${command} to open it again.`;
  return state;
}

/** Two buttons that switch what's shown. `labels` are [bold, small] pairs. */
function drawTabs(labels, shown, show) {
  at('tabs').replaceChildren(
    ...labels.map(([name, detail], i) => {
      const tab = make('button', { type: 'button' }, make('strong', { textContent: name }), detail || '');
      tab.setAttribute('aria-pressed', String(i === shown));
      tab.onclick = () => {
        show(i);
        at('tabs').children[i].focus();
      };
      return tab;
    }),
  );
}

/** Save works, and Telegram warns before closing, only while there's something to send. */
function allowSave(hasChanges) {
  at('save').disabled = !hasChanges;
  if (hasChanges) telegram?.enableClosingConfirmation?.();
  else telegram?.disableClosingConfirmation?.();
}

/** Sends one message to the bot, and Telegram closes the form. */
function send(data) {
  telegram?.disableClosingConfirmation?.();
  telegram.sendData(data);
}

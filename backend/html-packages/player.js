// The page around a package in the test browser. It answers like the JIG player, so that a package that
// waits for an answer goes on. Nothing leaves this page.
//
// Keep the messages in step with `frontend/src/contract/wire/ji-message.ts`.

/** Runs in the page: `heard` and `act` are for the test browser, and out of the package's reach. */
function standIn() {
  const MESSAGES = new Set([
    'Next',
    'Previous',
    'JumpToIndex',
    'SetMaxPoints',
    'AddPoints',
    'ResetTimer',
    'PauseTimer',
    'UnpauseTimer',
    'SetNavigationHandler',
    'ModuleAssist',
    'VideoPlaybackChanged',
    'KeyEvent',
    'SetKey',
    'GetKey',
  ]);
  const MAX_HEARD = 40;
  const kept = new Map();
  const heard = new Set();
  let takesSteps = false;
  let hasTimer = false;
  const tell = (message) =>
    document.querySelector('iframe').contentWindow.postMessage({ type: 'jiMessage', ...message }, '*');

  window.addEventListener('message', ({ source, data: sent }) => {
    if (source !== document.querySelector('iframe').contentWindow) return;
    if (sent?.type !== 'jiMessage') {
      if (heard.size < MAX_HEARD) heard.add(`not a jiMessage: ${short(sent)}`);
      return;
    }
    const { id, message, data } = sent;
    if (heard.size < MAX_HEARD) heard.add(data === undefined ? short(message) : `${short(message)} ${short(data)}`);
    const known = MESSAGES.has(message);
    if (id !== undefined) {
      const answer = message === 'GetKey' ? { data: kept.get(data?.key) ?? null } : {};
      tell(known ? { id, ok: true, ...answer } : { id, ok: false, error: `unknown message ${short(message)}` });
    }
    if (message === 'SetKey') kept.set(data?.key, data?.value);
    if (message === 'SetNavigationHandler') takesSteps = data === 'Module';
    if (message === 'ResetTimer') hasTimer = true;
    if (message === 'ModuleAssist' && data) {
      setTimeout(() => tell({ message: 'ModuleAssistDone', data: data.type }), 300);
    }
  });

  function short(value) {
    try {
      return String(typeof value === 'string' ? value : JSON.stringify(value)).slice(0, 200);
    } catch {
      return 'something else';
    }
  }

  window.heard = () => [...heard];
  window.act = (message) => {
    if (message === 'Next' && !takesSteps) return;
    if (message === 'TimerDone' && !hasTimer) return;
    tell({ message });
  };
}

/** The page, with the same frame as in `frontend/src/module/kinds/html-package/play`. */
const playerPage = (src) =>
  `<!DOCTYPE html><style>*{margin:0;border:0}iframe{display:block;width:100vw;height:100vh}</style><iframe sandbox="allow-scripts" allow="autoplay; fullscreen" src="${src}"></iframe><script>(${standIn})()</script>`;

module.exports = { playerPage };

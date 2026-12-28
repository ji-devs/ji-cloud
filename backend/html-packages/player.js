// The page around a package in the test browser. It answers like the JIG player, so that a package that
// waits for an answer goes on. Nothing leaves this page.
//
// Keep the messages in step with `frontend/src/contract/wire/ji-message.ts`.

/** Runs in the page: `heard`, `isLoading` and `act` are for the test browser, and out of the package's reach. */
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
    'Loading',
    'Ready',
  ]);
  const MAX_HEARD = 40;
  const kept = new Map();
  const heard = new Set();
  let takesSteps = false;
  let isLoading = false;
  let hasTimer = false;
  let maxPoints;
  let points = 0;
  /** What the JIG player would refuse, as far as it tells the reviewers something. */
  const mistake = (message, data) => {
    if (!MESSAGES.has(message)) return `unknown message ${short(message)}`;
    const takesNumber = ['SetMaxPoints', 'AddPoints', 'ResetTimer', 'JumpToIndex'].includes(message);
    if (takesNumber && !(Number.isInteger(data) && data >= 0)) return 'expected a whole number';
    if (message === 'SetMaxPoints' && !(data >= Math.max(points, 1) && data <= 100)) return 'expected 1 to 100';
    if (message === 'ResetTimer' && !(data >= 1 && data <= 3600)) return 'expected 1 to 3600';
    if (message === 'Loading' && data !== undefined && data !== null && !(Number.isInteger(data) && data >= 1 && data <= 3600)) return 'expected 1 to 3600';
    if (message !== 'AddPoints') return undefined;
    if (maxPoints === undefined) return 'send SetMaxPoints first';
    return points + data <= maxPoints ? undefined : `more than the ${maxPoints} points of SetMaxPoints`;
  };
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
    const error = mistake(message, data);
    if (error !== undefined && heard.size < MAX_HEARD) heard.add(`refused ${short(message)}: ${error}`);
    if (id !== undefined) {
      const answer = message === 'GetKey' ? { data: kept.get(data?.key) ?? null } : {};
      tell(error === undefined ? { id, ok: true, ...answer } : { id, ok: false, error });
    }
    if (error !== undefined) return;
    if (message === 'Loading') isLoading = true;
    if (message === 'Ready') isLoading = false;
    if (message === 'SetMaxPoints') maxPoints = data;
    if (message === 'AddPoints') points += data;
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
  window.isLoading = () => isLoading;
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

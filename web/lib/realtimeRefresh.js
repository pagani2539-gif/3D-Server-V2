export function createLatestRefreshCoordinator({
  run,
  onStart = () => {},
  onSuccess = () => {},
  onError = () => {},
  timeoutMs = 15000,
}) {
  let disposed = false;
  let inFlight = false;
  let queued = false;
  let queuedInput;
  let requestVersion = 0;
  let activeController = null;

  async function execute(input, version) {
    inFlight = true;
    const controller = new AbortController();
    activeController = controller;
    let timedOut = false;
    const timeout = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);

    onStart(input);
    try {
      const result = await run(input, controller.signal);
      if (!disposed && version === requestVersion) onSuccess(result, input);
    } catch (error) {
      const aborted = error?.name === 'AbortError';
      if (!disposed && version === requestVersion && (timedOut || !aborted)) {
        onError(error, { input, timedOut });
      }
    } finally {
      clearTimeout(timeout);
      if (activeController === controller) activeController = null;
      inFlight = false;

      if (!disposed && queued) {
        const nextInput = queuedInput;
        const nextVersion = requestVersion;
        queued = false;
        queuedInput = undefined;
        await execute(nextInput, nextVersion);
      }
    }
  }

  function request(input) {
    if (disposed) return Promise.resolve(false);
    const version = ++requestVersion;
    if (inFlight) {
      queued = true;
      queuedInput = input;
      return Promise.resolve(false);
    }
    return execute(input, version).then(() => true);
  }

  function dispose() {
    disposed = true;
    queued = false;
    queuedInput = undefined;
    activeController?.abort();
  }

  return { request, dispose, isInFlight: () => inFlight };
}

import { createLatestRefreshCoordinator } from '../lib/realtimeRefresh';

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

describe('latest refresh coordinator', () => {
  it('runs one request at a time, coalesces queued work and applies only the latest result', async () => {
    const runs = [];
    const successes = [];
    const coordinator = createLatestRefreshCoordinator({
      run: (input) => {
        const pending = deferred();
        runs.push({ input, pending });
        return pending.promise;
      },
      onSuccess: (result) => successes.push(result),
    });

    const firstRequest = coordinator.request('first');
    coordinator.request('second');
    coordinator.request('latest');

    expect(runs.map((run) => run.input)).toEqual(['first']);
    runs[0].pending.resolve('stale result');
    await Promise.resolve();
    await Promise.resolve();

    expect(runs.map((run) => run.input)).toEqual(['first', 'latest']);
    expect(successes).toEqual([]);
    runs[1].pending.resolve('fresh result');
    await firstRequest;

    expect(successes).toEqual(['fresh result']);
    expect(coordinator.isInFlight()).toBe(false);
  });

  it('aborts a timed-out request and reports the timeout', async () => {
    jest.useFakeTimers();
    const errors = [];
    const coordinator = createLatestRefreshCoordinator({
      timeoutMs: 1000,
      run: (_input, signal) => new Promise((_resolve, reject) => {
        signal.addEventListener('abort', () => {
          const error = new Error('aborted');
          error.name = 'AbortError';
          reject(error);
        });
      }),
      onError: (error, context) => errors.push({ error, context }),
    });

    const request = coordinator.request('slow');
    await jest.advanceTimersByTimeAsync(1000);
    await request;

    expect(errors).toHaveLength(1);
    expect(errors[0].context).toMatchObject({ input: 'slow', timedOut: true });
    jest.useRealTimers();
  });
});

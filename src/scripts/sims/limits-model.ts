/** How FlowForge runs a job: one step at a time, with the limits checked before and during each one.
 *  The rules come from services/worker (runner.py, handler.py, model.py). The steps and times are made up. */
export type Behaviour = 'normal' | 'loop' | 'hang';
export type StepState = 'pending' | 'running' | 'succeeded' | 'failed' | 'timed out' | 'skipped';

export const MAX_CALLS = 3;
export const MAX_SECONDS = 180;
export const steps = [
  { name: 'Collect', calls: 0 },
  { name: 'Check', calls: 0 },
  { name: 'Summarise', calls: 1 },
  { name: 'Report', calls: 0 },
];
const NORMAL_SECONDS = 12;

export interface Frame {
  states: StepState[];
  calls: number;
  seconds: number;
  /** Set once the final step has written the result. */
  result?: 'succeeded' | 'failed' | 'timed out';
  text: string;
}

export function* runJob(behaviours: Behaviour[], edited: boolean): Generator<Frame> {
  const states: StepState[] = steps.map(() => 'pending');
  let calls = 0;
  let seconds = 0;
  let result: Frame['result'];
  let text = '';
  const frame = (): Frame => ({ states: [...states], calls, seconds, result, text });

  for (const [i, step] of steps.entries()) {
    states[i] = 'running';
    text = `${step.name} is running.`;
    yield frame();
    if (edited) {
      states[i] = 'failed';
      text = `${step.name} was refused. The file no longer matches the fingerprint this run started with.`;
    } else if (behaviours[i] === 'loop') {
      // Each call is counted before it's made, so the one over the limit never happens.
      while (calls < MAX_CALLS) {
        calls++;
        seconds += 4;
        yield frame();
      }
      states[i] = 'failed';
      text = `${step.name} asked for call number ${MAX_CALLS + 1} and was refused. The limit is ${MAX_CALLS}.`;
    } else if (behaviours[i] === 'hang') {
      while (seconds < MAX_SECONDS) {
        seconds = Math.min(MAX_SECONDS, seconds + 24);
        yield frame();
      }
      states[i] = 'timed out';
      text = `${step.name} was cut off at ${MAX_SECONDS} seconds, the limit for the whole job.`;
    } else {
      calls += step.calls;
      seconds += NORMAL_SECONDS;
      states[i] = 'succeeded';
    }
    if (states[i] !== 'succeeded') break;
    yield frame();
  }

  const bad = states.find((s) => s === 'failed' || s === 'timed out') as Frame['result'];
  states.forEach((s, i) => { if (s === 'pending') states[i] = 'skipped'; });
  result = bad ?? 'succeeded';
  text = bad ? `${text}${states.includes('skipped') ? ' The rest were skipped,' : ' The run stopped,'} and the result was still recorded.` : 'Every step finished inside its limits, and the result was recorded.';
  yield frame();
}

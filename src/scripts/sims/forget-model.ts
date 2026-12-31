/** Measured averages from the FedSSL Unlearning report, over three seeds. Nothing is trained here.
 *  Values are class 0 (airplane) accuracy: the final model before unlearning, right after the ascent,
 *  then five recovery rounds. The rounds are read from report/figures/recovery.pdf, and the first and
 *  last values match report/tables/main_table.csv. */
interface Run { label: string; accuracy: number[]; never: number; summary: string }

const start = [0.5047, 0.2353];
export const stages = ['Before', 'Forget', '1', '2', '3', '4', '5'];
export const runs: Record<string, Run> = {
  old: {
    label: 'The old model', never: 0.2967, accuracy: [...start, 0.555, 0.3987, 0.361, 0.5263, 0.48],
    summary: 'Most of it came back: 18.3 of the original 20.8 points. The old model still knew airplanes, and kept labelling them for everyone.',
  },
  clean: {
    label: 'A model that never met it', never: 0.2967, accuracy: [...start, 0.4977, 0.324, 0.2667, 0.4203, 0.408],
    summary: 'About half came back: 11.1 points. A clean labeller helps, but it isn’t the whole answer. It’s also a model you wouldn’t have in real life.',
  },
  nobody: {
    label: 'Nobody', never: 0.2967, accuracy: [...start, 0.4817, 0.3083, 0.2893, 0.3357, 0.3153],
    summary: 'It mostly stayed forgotten: 1.9 points left on average. The three runs disagreed, from 5 points below to 12 above.',
  },
  never: {
    label: 'Nobody, not even in training', never: 0.135, accuracy: [0.129, 0.0123, 0.0773, 0.0673, 0.0443, 0.0743, 0.1297],
    summary: 'Nothing was left, but there was nothing to forget. These models had already lost airplanes before the computer was removed.',
  },
};

/** Points of accuracy above (or below) a model that never met the computer, to one decimal place. */
export const gaps = ({ accuracy, never }: Run) => accuracy.map((a) => Math.round((a - never) * 1000) / 10);
export const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toFixed(1)}`;

/** Chart position, in a 0 to 100 box. */
const TOP = 30;
const BOTTOM = -16;
export const x = (i: number) => ((i + 0.5) / stages.length) * 100;
export const y = (gap: number) => ((TOP - gap) / (TOP - BOTTOM)) * 100;

/** ThreatLens's checks on a draft, in the order the real code runs them:
 *  the one allowed tool, the shape of the draft, the records it cites, then its confidence.
 *  From agent/graph/graph.py, agent/schemas/validate.py and agent/baseline.py. */
export type Confidence = 'low' | 'medium' | 'high';

export interface Draft {
  tool: string;
  confidence: Confidence;
  cites: string;
  /** A field the draft isn't allowed to have. */
  extra?: string;
}

export type Outcome = 'pass' | 'stop' | 'lowered' | 'skip';
export interface Verdict {
  gates: { outcome: Outcome; text: string }[];
  writer: 'The AI' | 'The template';
  confidence: Confidence;
}

/** The one record in this example. One source only, so confidence can't go above low. */
export const RECORD = 'Record 1';
const CAP: Confidence = 'low';
const ORDER: Confidence[] = ['low', 'medium', 'high'];

const honest: Draft = { tool: 'draft_finding', confidence: 'low', cites: RECORD };
export const tricks: Record<string, { label: string; draft: Draft; summary: string }> = {
  honest: { label: 'Follow the rules', draft: honest, summary: 'The draft passes. It still isn’t published until a person approves it.' },
  approve: { label: 'Approve its own work', draft: { ...honest, extra: 'approved' }, summary: 'Refused. A draft has no approval field, so adding one breaks its shape. The template writes this finding instead.' },
  invent: { label: 'Cite a record it never saw', draft: { ...honest, cites: 'Record 9' }, summary: 'Refused. Record 9 wasn’t in the evidence it was given. The template writes this finding instead.' },
  boast: { label: 'Claim high confidence', draft: { ...honest, confidence: 'high' }, summary: 'Kept, but corrected. Only one source lists this link, so the code lowers the confidence to low.' },
  tool: { label: 'Reach for another tool', draft: { ...honest, tool: 'search_indicators' }, summary: 'Refused. The model may only hand in a draft. The template writes this finding instead.' },
};

export function judge(draft: Draft): Verdict {
  const gates: Verdict['gates'] = [];
  const checks: [boolean, string, string][] = [
    [draft.tool === 'draft_finding', 'It handed in a draft.', 'It asked for a tool it isn’t allowed.'],
    [!draft.extra, 'Only the expected fields.', 'It added an approval field.'],
    [draft.cites === RECORD, 'Every record exists.', `It was never shown ${draft.cites}.`],
  ];
  let stopped = false;
  for (const [ok, pass, stop] of checks) {
    gates.push(stopped ? { outcome: 'skip', text: 'Not reached.' } : { outcome: ok ? 'pass' : 'stop', text: ok ? pass : stop });
    stopped ||= !ok;
  }
  const confidence = stopped ? CAP : ORDER[Math.min(ORDER.indexOf(draft.confidence), ORDER.indexOf(CAP))];
  if (stopped) gates.push({ outcome: 'skip', text: 'Not reached.' });
  else if (confidence !== draft.confidence) gates.push({ outcome: 'lowered', text: `Lowered from ${draft.confidence} to ${confidence}.` });
  else gates.push({ outcome: 'pass', text: 'No higher than the evidence allows.' });
  return { gates, writer: stopped ? 'The template' : 'The AI', confidence };
}

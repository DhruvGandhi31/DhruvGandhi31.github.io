// Fails if the built site has placeholder text, or a PDF with a phone number in it.
// The deploy workflow runs this before publishing.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { constants, inflateSync } from 'node:zlib';

// ThreatLens's sample link really does end in .example.net, so that one is allowed.
const PLACEHOLDER = /lorem|ipsum|TODO\(dhruv\)|(?<!login-verify)\.example\b/i;
const PHONE = /\+\d{9,14}|(?<!\d)04\d{8}|tel:/;
const problems = [];

/** The text of a PDF with the spaces removed. Enough to spot a phone number. */
function pdfText(file) {
  const bytes = readFileSync(file);
  const raw = bytes.toString('latin1');
  let text = raw;
  for (let at = raw.indexOf('stream'); at !== -1; at = raw.indexOf('stream', at + 6)) {
    if (raw.startsWith('end', at - 3)) continue;
    const start = at + (raw[at + 6] === '\r' ? 8 : 7);
    try {
      text += inflateSync(bytes.subarray(start), { finishFlush: constants.Z_SYNC_FLUSH }).toString('latin1');
    } catch {} // Not a compressed stream.
  }
  return [...text.matchAll(/\(([^()]*)\)/g)].map((m) => m[1]).join('').replace(/[\s-]/g, '');
}

for (const name of readdirSync('dist', { recursive: true })) {
  const file = join('dist', String(name));
  if (/\.pdf$/i.test(file)) {
    const text = pdfText(file);
    // Every résumé has the name in it, so if it's missing the text couldn't be read.
    if (!/gandhi/i.test(text)) problems.push(`${file}: couldn't read this PDF, so check it for a phone number by hand`);
    else if (PHONE.test(text)) problems.push(`${file}: has a phone number in it`);
  } else if (/\.(html|xml|txt|webmanifest)$/.test(file) && !file.includes('OFL-')) {
    if (PLACEHOLDER.test(readFileSync(file, 'utf8'))) problems.push(`${file}: still has placeholder text`);
  }
}

if (problems.length) {
  console.error(`Not ready to publish.\n${problems.map((p) => `  ${p}`).join('\n')}`);
  process.exit(1);
}
console.log('No placeholders or phone numbers found. Safe to publish.');

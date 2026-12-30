const STEP = /^\d\d:\d\d\.\d{3} (.+)$/;
const VIOLATION = /^(\w+) was violated:$/;
const LONGEST_EXPLANATION = 600;
/** Enough steps to see how it got there. The trace has them all. */
const STEPS_SHOWN = 5;

/** What Bombadil says about a violation, up to its next step, violation or summary. */
function explanationAt(lines, start) {
  const end = lines.findIndex(
    (line, at) =>
      at >= start && (STEP.test(line) || VIOLATION.test(line) || line.startsWith('Test finished')),
  );
  const told = lines.slice(start, end < 0 ? undefined : end).map((line) => line.trim());
  return told.filter(Boolean).join(' ').slice(0, LONGEST_EXPLANATION);
}

/** The first time each rule broke, how, and the steps just before it. */
function violationsIn(output) {
  const found = new Map();
  const steps = [];
  const lines = output.split('\n');
  for (const [at, line] of lines.entries()) {
    const step = line.match(STEP);
    if (step) steps.push(step[1]);
    const rule = line.match(VIOLATION)?.[1];
    if (rule && !found.has(rule))
      found.set(
        rule,
        `${rule}: ${explanationAt(lines, at + 1)} After: ${steps.slice(-STEPS_SHOWN).join('; ')}`,
      );
  }
  return [...found.values()];
}

/** What one Bombadil run found. A run that stopped for another reason tells that instead. */
export function findingsOf({ code, output }) {
  if (code === 0) return [];
  const found = violationsIn(output);
  return found.length ? found : [`Exploring stopped: ${output.slice(-LONGEST_EXPLANATION)}`];
}

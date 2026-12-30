/**
 * Runs the stages in order and says whether all of them passed. Every step of a failing stage
 * finishes, so one run reports everything wrong in it. Only failing steps print their output.
 */
export async function runStages(stages, { runScript, now, log }) {
  const startedAt = now();
  const seconds = (since) => `${((now() - since) / 1000).toFixed(1)}s`;
  for (const stage of stages) {
    const passed = await Promise.all(
      stage.map(async (script) => {
        const stepStartedAt = now();
        const result = await runScript(script);
        log(`${result.passed ? 'passed' : 'FAILED'} ${script} (${seconds(stepStartedAt)})`);
        if (!result.passed) log(result.output);
        return result.passed;
      }),
    );
    if (passed.includes(false)) {
      log(`Check failed after ${seconds(startedAt)}`);
      return false;
    }
  }
  log(`Check passed in ${seconds(startedAt)}`);
  return true;
}

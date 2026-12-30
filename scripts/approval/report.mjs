/** Prints what waits for Elliott. Exit code 3 means something does. */
export function report(waiting) {
  if (!waiting.length) {
    console.log("Merges without Elliott's approval, unless it changes who can sign in elsewhere.");
    return;
  }
  console.log("Needs Elliott's approval before it merges:");
  for (const { file, reason } of waiting) console.log(`- ${file} (${reason})`);
  process.exitCode = 3;
}

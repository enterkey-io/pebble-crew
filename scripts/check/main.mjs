/** npm run check: every fast check a change passes before it merges, at the same time. */
import { spawn } from 'node:child_process';
import { runStages } from './run-stages.mjs';
import { stages } from './stages.mjs';

const runScript = (script) =>
  new Promise((done) => {
    let output = '';
    const child = spawn('npm', ['run', '--silent', script], { stdio: ['ignore', 'pipe', 'pipe'] });
    for (const stream of [child.stdout, child.stderr])
      stream.setEncoding('utf8').on('data', (text) => (output += text));
    child.on('error', (error) => done({ passed: false, output: output + error.message }));
    child.on('close', (code) => done({ passed: code === 0, output }));
  });

const passed = await runStages(stages, { runScript, now: Date.now, log: console.log });
if (!passed) process.exitCode = 1;

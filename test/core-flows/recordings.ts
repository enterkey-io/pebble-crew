import type { FullResult, Reporter, TestCase, TestResult } from '@playwright/test/reporter';
import { copyFileSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Collects one short-named video per flow in test-results/recordings. A passing run without them
 * fails: Playwright only skips a video it can't make.
 */
export default class Recordings implements Reporter {
  private readonly directory = 'test-results/recordings';
  private readonly missing: string[] = [];

  onTestEnd(test: TestCase, result: TestResult) {
    if (result.status === 'skipped') return;
    const name = `${test.parent.project()!.name}-${test.title.split(':')[0]!.replaceAll(' ', '-')}`;
    const target = join(this.directory, `${name}.webm`);
    rmSync(target, { force: true });
    const video = result.attachments.find((attachment) => attachment.name === 'video')?.path;
    if (!video) {
      this.missing.push(name);
      return;
    }
    mkdirSync(this.directory, { recursive: true });
    copyFileSync(video, target);
  }

  onEnd(result: FullResult) {
    if (!this.missing.length) return;
    console.error(`No recording of: ${this.missing.join(', ')}. Is Playwright's ffmpeg installed?`);
    if (result.status === 'passed') return Promise.resolve({ status: 'failed' as const });
  }
}

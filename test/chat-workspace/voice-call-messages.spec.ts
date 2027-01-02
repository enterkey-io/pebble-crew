import { test, expect } from '@playwright/test';
import type { BrowserContext, Page, WebSocketRoute } from '@playwright/test';
import { emit, installFixture } from './fixtures';
import { openApp, reloadApp } from './app-driver';

test.use({ serviceWorkers: 'block' });

type Row = Record<string, unknown> & { row_id: number };
type Turn = {
  /** What the bridge answers once the Pebble's turn settles. */
  status: Record<string, unknown>;
  /** The rows of this turn that the bridge leaves visible in the chat. */
  left?: Record<string, unknown>[];
};

const callId = 'e'.repeat(32);
const hidden = (row_id: number): Row => ({ row_id, role: 'system', text: '', timestamp: row_id });

/** A ready call on `provider`, whose chat holds only what the bridge would show. */
async function callFixture(
  context: BrowserContext,
  page: Page,
  provider: 'elevenlabs' | 'grok',
  turns: Turn[],
) {
  const messages: Row[] = [{ row_id: 1, role: 'assistant', text: 'Ready.', timestamp: 1 }];
  const calls: { id: string; ended_at: number }[] = [];
  const submitted: string[] = [];
  let turn: Turn | undefined;
  await installFixture(context, {
    voice: true,
    open: (profile) => ({ session_id: `session-${profile}`, messages, voice_calls: calls }),
    historyPage: () => ({ messages, voice_calls: calls }),
  });
  await page.route('**/v1/rpc', async (route) => {
    const { operation, params } = route.request().postDataJSON();
    const reply = (result: unknown) => route.fulfill({ json: { result } });
    if (operation === 'secrets.pending') return reply({ requests: [] });
    if (['voice.status', 'voice.preferences'].includes(operation))
      return reply({
        supported: true,
        provider,
        providers: ['openai', 'elevenlabs', 'grok'],
        configured: true,
        voice: 'eve',
        voices: ['eve'],
        voice_labels: {},
        setup_complete: true,
        key_confirmed: true,
      });
    if (operation === 'voice.start')
      return reply(
        provider === 'grok'
          ? {
              call_id: callId,
              token: 'synthetic-client-secret-value',
              model: 'grok-voice-latest',
              voice: 'eve',
              instructions: 'You are Arlo.',
              history: [],
            }
          : { call_id: callId, token: 'synthetic_test_ticket' },
      );
    if (operation === 'voice.submit') {
      turn = turns[submitted.length];
      submitted.push(params.text);
      const row = submitted.length * 10;
      messages.push(hidden(row));
      return reply({ state: 'pending', user_row_id: row });
    }
    if (operation === 'voice.turn' && turn) {
      const row = submitted.length * 10;
      (turn.left ?? []).forEach((left, index) =>
        messages.push({ ...left, row_id: row + index + 1, timestamp: row + index + 1 }),
      );
      const { status } = turn;
      turn = undefined;
      // The app reads the chat again when the Pebble's turn completes.
      await emit(page, 'message.complete', {
        persisted_turn: { user_row_id: row },
        status: status.state === 'failed' ? 'error' : 'complete',
      });
      return reply(status);
    }
    if (operation === 'voice.end') {
      calls.push({ id: 'f'.repeat(64), ended_at: 1000 });
      return reply({ call: calls[0] });
    }
    await route.fallback();
  });
  return { submitted };
}

const ready = (text?: string) => ({
  state: 'ready',
  assistant_row_id: 99,
  ...(text ? { assistant_text: text } : {}),
});
const failureNote = {
  role: 'assistant',
  display_kind: 'failed_turn',
  text: 'Your request was not processed.',
};

test('what a call says about a turn sends the owner somewhere they can find it', async ({
  page,
  context,
}, info) => {
  const { submitted } = await callFixture(context, page, 'elevenlabs', [
    { status: ready('The report is ready.') },
    { status: { state: 'failed' }, left: [failureNote] },
    { status: { state: 'uncertain' } },
    { status: ready() },
  ]);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'mediaDevices', {
      value: {
        getUserMedia: async () => {
          const audio = new AudioContext();
          const oscillator = audio.createOscillator();
          const output = audio.createMediaStreamDestination();
          const gain = audio.createGain();
          gain.gain.value = 0;
          Reflect.set(window, '__speak', (level: number) => {
            gain.gain.value = level;
          });
          oscillator.connect(gain).connect(output);
          oscillator.start();
          return output.stream;
        },
      },
    });
  });
  const sockets: WebSocketRoute[] = [];
  let committed = 0;
  await page.routeWebSocket(
    /wss:\/\/api\.elevenlabs\.io\/v1\/speech-to-text\/realtime\?/,
    (route) => {
      sockets.push(route);
      route.onMessage((raw) => {
        if (JSON.parse(String(raw)).commit === true) committed++;
      });
      route.send(JSON.stringify({ message_type: 'session_started' }));
    },
  );
  await page.route('**/v1/voice/speech', (route) =>
    route.fulfill({ status: 400, json: { code: 'ELEVEN_SPEECH_UNAVAILABLE' } }),
  );
  await openApp(page);
  await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'Voice chat', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Mute microphone' })).toBeVisible();
  const enableAudio = page.getByRole('button', { name: 'Enable audio', exact: true });
  if (await enableAudio.isVisible()) await enableAudio.click();
  const say = async (text: string) => {
    const turn = submitted.length + 1;
    await page.evaluate(() => Reflect.get(window, '__speak')(0.3));
    await page.waitForTimeout(300);
    await page.evaluate(() => Reflect.get(window, '__speak')(0));
    await expect.poll(() => committed).toBe(turn);
    sockets.at(-1)?.send(JSON.stringify({ message_type: 'committed_transcript', text }));
    await expect.poll(() => submitted.length).toBe(turn);
  };
  const surface = page.locator('[data-slot="voice-call-surface"]');
  const alert = surface.getByRole('alert');
  const log = page.getByRole('log');
  const settled = async (name: string) =>
    page.screenshot({ path: info.outputPath(`${name}.png`), animations: 'disabled' });

  await say('Check the report.');
  await expect
    .soft(alert)
    .toHaveText(
      'Voice could not read the reply. It’s in the voice transcript until this call ends.',
    );
  await page.getByRole('button', { name: 'Show voice transcript' }).click();
  const transcript = page.getByRole('region', { name: 'Voice transcript' });
  await expect(transcript).toContainText('The report is ready.');
  await expect(log).not.toContainText('The report is ready.');
  await settled('reply-not-read');

  await say('Send the summary.');
  await expect
    .soft(alert)
    .toHaveText('Hermes could not finish this turn. Ask Arlo what ran before repeating it.');
  await expect(log).toContainText('Your request was not processed.');
  await settled('turn-failed');

  await say('Book the room.');
  await expect
    .soft(alert)
    .toHaveText(
      'Hermes could not confirm the spoken reply. Ask Arlo whether it ran before repeating it.',
    );
  await settled('turn-unconfirmed');

  await say('Read the notes.');
  await expect.soft(alert).toHaveText('Voice could not read the reply. Ask Arlo for it.');
  await settled('reply-without-text');

  await page.getByRole('button', { name: 'Stop voice call' }).click();
  await expect(log.getByText('Voice call ended', { exact: true })).toBeVisible();
  await reloadApp(page);
  await expect(log.getByText('Voice call ended', { exact: true })).toBeVisible();
  await expect(log).not.toContainText('The report is ready.');
  await settled('after-reload');
});

test('a live voice model is never told that a call turn is in the chat', async ({
  page,
  context,
}) => {
  const { submitted } = await callFixture(context, page, 'grok', [
    { status: ready() },
    { status: { state: 'failed' } },
    { status: { state: 'uncertain' } },
  ]);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'mediaDevices', {
      value: {
        getUserMedia: async () => {
          const audio = new AudioContext();
          const oscillator = audio.createOscillator();
          const output = audio.createMediaStreamDestination();
          oscillator.connect(output);
          oscillator.start();
          return output.stream;
        },
      },
    });
  });
  const sockets: WebSocketRoute[] = [];
  const answers: string[] = [];
  await page.routeWebSocket(/wss:\/\/api\.x\.ai\/v1\/realtime\?/, (route) => {
    sockets.push(route);
    route.onMessage((raw) => {
      const data = JSON.parse(String(raw));
      if (data.type === 'session.update') route.send(JSON.stringify({ type: 'session.updated' }));
      if (data.item?.type === 'function_call_output') answers.push(data.item.output);
    });
  });
  await openApp(page);
  await expect(page.getByLabel('Message', { exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'Voice chat', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Mute microphone' })).toBeVisible();
  const ask = async (request: string) => {
    const turn = answers.length + 1;
    sockets.at(-1)?.send(
      JSON.stringify({
        type: 'response.function_call_arguments.done',
        name: 'ask_pebble',
        call_id: `tool-${turn}`,
        arguments: JSON.stringify({ request }),
      }),
    );
    await expect.poll(() => submitted.length).toBe(turn);
    await expect.poll(() => answers.length).toBe(turn);
    return answers.at(-1);
  };
  expect
    .soft(await ask('Read the notes.'))
    .toBe(
      'That finished, but its answer could not be read here. Say so briefly. The owner can ask what the answer was; do not run the request again.',
    );
  expect
    .soft(await ask('Send the summary.'))
    .toBe(
      'That request could not be finished. Say so briefly. Some of it may have run, so find out what happened before running it again.',
    );
  expect
    .soft(await ask('Book the room.'))
    .toBe(
      'That request could not be confirmed and may have run or still be running. Tell the owner to ask whether it ran before repeating it.',
    );
});

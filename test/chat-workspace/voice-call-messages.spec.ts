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

/** A started ElevenLabs call. `say` is one thing the owner says, submitted as a turn. */
async function spokenCall(
  context: BrowserContext,
  page: Page,
  turns: Turn[],
  /** Whether the nth request for a reply's audio gets audio. */
  plays: (request: number) => boolean = () => false,
) {
  const { submitted } = await callFixture(context, page, 'elevenlabs', turns);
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
  let speechRequests = 0;
  await page.route('**/v1/voice/speech', (route) =>
    plays(++speechRequests)
      ? route.fulfill({ contentType: 'application/octet-stream', body: Buffer.alloc(4800) })
      : route.fulfill({ status: 400, json: { code: 'ELEVEN_SPEECH_UNAVAILABLE' } }),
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
  return {
    say,
    alert: surface.getByRole('alert'),
    transcript: page.getByRole('region', { name: 'Voice transcript' }),
    log: page.getByRole('log'),
  };
}

test('what a call says about a turn sends the owner somewhere they can find it', async ({
  page,
  context,
}, info) => {
  const { say, alert, transcript, log } = await spokenCall(context, page, [
    { status: ready('The report is ready.') },
    { status: { state: 'failed' }, left: [failureNote] },
    { status: { state: 'uncertain' } },
    { status: ready() },
  ]);
  const settled = async (name: string) =>
    page.screenshot({ path: info.outputPath(`${name}.png`), animations: 'disabled' });

  await say('Check the report.');
  await expect.soft(alert).toHaveText('Voice could not read a reply. Ask Arlo for it.');
  await page.getByRole('button', { name: 'Show voice transcript' }).click();
  await expect(transcript).toContainText('The report is ready.');
  await expect(log).not.toContainText('The report is ready.');
  await settled('reply-not-read');

  await say('Send the summary.');
  await expect
    .soft(alert)
    .toHaveText('Hermes could not finish a spoken request. Ask Arlo what ran before repeating it.');
  await expect(log).toContainText('Your request was not processed.');
  await settled('turn-failed');

  await say('Book the room.');
  await expect
    .soft(alert)
    .toHaveText(
      'Hermes could not confirm a spoken request. Ask Arlo whether it ran before repeating it.',
    );
  await settled('turn-unconfirmed');

  await say('Read the notes.');
  await expect.soft(alert).toHaveText('Voice could not read a reply. Ask Arlo for it.');
  await settled('reply-without-text');

  await page.getByRole('button', { name: 'Stop voice call' }).click();
  await expect(log.getByText('Voice call ended', { exact: true })).toBeVisible();
  await reloadApp(page);
  await expect(log.getByText('Voice call ended', { exact: true })).toBeVisible();
  await expect(log).not.toContainText('The report is ready.');
  await settled('after-reload');
});

test('the message about an unread reply stays true after the transcript drops the reply', async ({
  page,
  context,
}) => {
  test.setTimeout(150_000);
  // The transcript keeps 40 entries, and each turn adds what was said and its reply.
  const later = Array.from({ length: 20 }, (_, index) => `Answer number ${index + 1}.`);
  const { say, alert, transcript } = await spokenCall(
    context,
    page,
    [{ status: ready('The report is ready.') }, ...later.map((text) => ({ status: ready(text) }))],
    (request) => request > 1,
  );
  await say('Check the report.');
  await expect(alert).toBeVisible();
  await page.getByRole('button', { name: 'Show voice transcript' }).click();
  await expect(transcript).toContainText('The report is ready.');
  for (const text of later) {
    await say(`Question for ${text}`);
    await expect(transcript).toContainText(text);
  }
  await expect(transcript).not.toContainText('The report is ready.');
  await expect(alert).toHaveText('Voice could not read a reply. Ask Arlo for it.');
});

test('a warning about an earlier request stays true after a later turn succeeds', async ({
  page,
  context,
}) => {
  const { say, alert, transcript } = await spokenCall(
    context,
    page,
    [
      { status: { state: 'failed' } },
      { status: ready('Sent.') },
      { status: { state: 'uncertain' } },
      { status: ready('Noted.') },
    ],
    () => true,
  );
  await page.getByRole('button', { name: 'Show voice transcript' }).click();
  for (const [request, reply, warning] of [
    ['Send the summary.', 'Sent.', 'finish a spoken request. Ask Arlo what ran'],
    ['Book the room.', 'Noted.', 'confirm a spoken request. Ask Arlo whether it ran'],
  ]) {
    await say(request!);
    await expect.soft(alert).toContainText(warning!);
    await say('Something else.');
    await expect(transcript).toContainText(reply!);
    // The earlier request may still have done part of its work, so the warning stays.
    await expect.soft(alert).toContainText(warning!);
  }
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

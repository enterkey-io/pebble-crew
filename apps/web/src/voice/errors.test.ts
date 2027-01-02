import { describe, expect, it } from 'vitest';
import { ClientError, voiceErrors } from '@hermes-client/core';
import type { ErrorCode } from '@hermes-client/core';
import { settings } from './decode';
import type { VoiceProvider } from './decode';
import { voiceFailure, VoiceStartError } from './errors';

const shown = (code: ErrorCode, provider: VoiceProvider | undefined) =>
  voiceFailure(new VoiceStartError('provider', new ClientError(code)), provider);
const sharedCodes = (Object.keys(voiceErrors) as (keyof typeof voiceErrors)[]).filter(
  (code) => code.startsWith('VOICE_') && code !== 'VOICE_MEDIA_ONLY_REQUIRED',
);

describe('voice boundaries', () => {
  it('distinguishes output-only provider failure from microphone permission', () => {
    expect(
      voiceFailure(
        new VoiceStartError('provider', new ClientError('VOICE_KEY_REJECTED')),
        'openai',
        true,
      ),
    ).toContain('rejected this saved key');
    expect(
      voiceFailure(
        new VoiceStartError('provider', new Error('PRIVATE VENDOR BODY')),
        'openai',
        true,
      ),
    ).not.toContain('PRIVATE');
    expect(
      voiceFailure(
        new VoiceStartError('microphone', new DOMException('Denied', 'NotAllowedError')),
        'openai',
      ),
    ).toContain('Microphone access is blocked');
    expect(
      voiceFailure(
        new VoiceStartError('microphone', new DOMException('Missing', 'NotFoundError')),
        'openai',
      ),
    ).toContain('No microphone');
  });
  it.each([
    ['VOICE_KEY_REQUIRED', 'Add an xAI API key to use voice.'],
    ['VOICE_KEY_REJECTED', 'xAI rejected this saved key.'],
    [
      'VOICE_ACCESS_DENIED',
      'xAI refused voice access for this key. Check the key’s permissions and your xAI account.',
    ],
    [
      'VOICE_RATE_LIMITED',
      'xAI limited this request. Wait a moment, then try again. If it continues, check your xAI account’s limits.',
    ],
    ['VOICE_PROVIDER_UNAVAILABLE', 'Grok voice is temporarily unavailable. Try again shortly.'],
    [
      'VOICE_PROVIDER_UNREACHABLE',
      'Your Hermes server could not reach xAI. Check its network connection.',
    ],
    [
      'VOICE_SETUP_FAILED',
      'Hermes could not confirm voice setup. Check this Pebble’s voice configuration.',
    ],
    ['VOICE_PREFERENCES_FAILED', 'Hermes could not save your voice settings.'],
  ] as const)('tells a Grok owner about xAI or Grok for %s', (code, message) => {
    expect(shown(code, 'grok')).toBe(message);
  });
  it('keeps the OpenAI advice for an OpenAI owner', () => {
    expect(shown('VOICE_KEY_REJECTED', 'openai')).toBe('OpenAI rejected this saved key.');
    expect(shown('VOICE_CREDITS_EXHAUSTED', 'openai')).toBe(
      'Your OpenAI organization has no prepaid credits remaining. Add credits to use voice.',
    );
    expect(shown('ELEVEN_KEY_REJECTED', 'elevenlabs')).toBe('ElevenLabs rejected this saved key.');
  });
  it.each(sharedCodes)('names no other provider for %s', (code) => {
    expect(new ClientError(code).message).not.toMatch(/OpenAI|xAI|Grok|ElevenLabs/);
    expect(shown(code, undefined)).toBe(new ClientError(code).message);
    expect(shown(code, 'grok')).not.toMatch(/OpenAI|ElevenLabs|organization|project|prepaid/i);
    expect(shown(code, 'openai')).not.toMatch(/xAI|Grok|ElevenLabs/);
    expect(shown(code, 'elevenlabs')).not.toMatch(/OpenAI|xAI|Grok/);
  });
  it('decodes voice and owner-saved setup without guessing readiness', () => {
    const value = {
      supported: true,
      configured: true,
      voice: 'marin',
      voices: ['marin'],
      setup_complete: false,
    };
    expect(settings(value)).toMatchObject({ voice: 'marin', setupComplete: false });
    expect(settings({ ...value, speed: 1.25 })).not.toHaveProperty('speed');
    expect(() => settings({ ...value, setup_complete: undefined })).toThrow();
  });
});

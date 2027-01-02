import { ClientError } from '@hermes-client/core';
import type { ErrorCode } from '@hermes-client/core';
import type { VoiceProvider } from './decode';

/** The bridge shares its VOICE_ codes between providers; a code not listed keeps the neutral text. */
const providerWording: Record<VoiceProvider, Partial<Record<ErrorCode, string>>> = {
  openai: {
    VOICE_KEY_REQUIRED: 'Add an OpenAI API key to use voice.',
    VOICE_KEY_REJECTED: 'OpenAI rejected this saved key.',
    VOICE_ACCESS_DENIED:
      'This OpenAI project does not have live voice access. Check its model permissions.',
    VOICE_LIMIT_REACHED:
      'OpenAI limited this request. Try again later, or check your project’s limits if it continues.',
    VOICE_RATE_LIMITED:
      'OpenAI is rate limiting voice requests. Wait a moment before trying again.',
    VOICE_CREDITS_EXHAUSTED:
      'Your OpenAI organization has no prepaid credits remaining. Add credits to use voice.',
    VOICE_SPEND_LIMIT_REACHED:
      'Your OpenAI project or organization reached its spending limit. Update that limit to use voice.',
    VOICE_QUOTA_EXHAUSTED:
      'Your OpenAI project or organization has no available API quota. Check its usage limits and billing.',
    VOICE_PROVIDER_UNAVAILABLE: 'OpenAI live voice is temporarily unavailable. Try again shortly.',
    VOICE_OFFER_REJECTED:
      'OpenAI rejected the voice connection request. Check the configured model and endpoint in Hermes.',
    VOICE_PROVIDER_TIMEOUT:
      'OpenAI did not answer the voice connection request in time. Try again.',
    VOICE_PROVIDER_UNREACHABLE:
      'Your Hermes server could not reach OpenAI. Check its network connection.',
  },
  elevenlabs: {},
  grok: {
    VOICE_KEY_REQUIRED: 'Add an xAI API key to use voice.',
    VOICE_KEY_REJECTED: 'xAI rejected this saved key.',
    VOICE_ACCESS_DENIED:
      'xAI refused voice access for this key. Check the key’s permissions and your xAI account.',
    VOICE_RATE_LIMITED:
      'xAI limited this request. Wait a moment, then try again. If it continues, check your xAI account’s limits.',
    VOICE_PROVIDER_UNAVAILABLE: 'Grok voice is temporarily unavailable. Try again shortly.',
    VOICE_PROVIDER_UNREACHABLE:
      'Your Hermes server could not reach xAI. Check its network connection.',
  },
};

export class VoiceStartError extends Error {
  constructor(
    readonly stage: 'microphone' | 'transport' | 'provider',
    readonly reason: unknown,
  ) {
    super('Voice connection failed');
  }
}
export function rejectedVoiceKey(cause: unknown): boolean {
  const reason = cause instanceof VoiceStartError ? cause.reason : cause;
  return (
    reason instanceof ClientError &&
    [
      'VOICE_KEY_REJECTED',
      'VOICE_KEY_REQUIRED',
      'ELEVEN_KEY_REJECTED',
      'ELEVEN_KEY_REQUIRED',
    ].includes(reason.code)
  );
}

export function voiceFailure(
  cause: unknown,
  provider: VoiceProvider | undefined,
  preview = false,
): string {
  const reason = cause instanceof VoiceStartError ? cause.reason : cause;
  if (reason instanceof ClientError)
    return (provider && providerWording[provider][reason.code]) ?? reason.message;
  if (cause instanceof VoiceStartError && cause.stage === 'microphone') {
    if (reason instanceof DOMException && reason.name === 'NotSupportedError')
      return 'Microphone access is unavailable. Open Pebble Crew over HTTPS in a supported browser.';
    if (reason instanceof DOMException && reason.name === 'NotFoundError')
      return 'No microphone was found. Connect one, then try again.';
    if (reason instanceof DOMException && reason.name === 'NotReadableError')
      return 'Your microphone is in use or unavailable. Close other audio apps, then try again.';
    return 'Microphone access is blocked. Allow it in your browser’s site settings, then try again.';
  }
  return preview
    ? 'The voice preview could not connect. Try again. Preview does not use your microphone.'
    : 'The voice connection could not start. Try again; your text chat is still available.';
}

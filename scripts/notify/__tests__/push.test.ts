import { describe, expect, it } from 'vitest';
import { isTrustedPushEndpoint } from '../push';

describe('isTrustedPushEndpoint', () => {
  it('accepts standard HTTPS browser push services', () => {
    expect(isTrustedPushEndpoint('https://fcm.googleapis.com/fcm/send/abc123')).toBe(true);
    expect(
      isTrustedPushEndpoint('https://updates.push.services.mozilla.com/wpush/v2/token')
    ).toBe(true);
    expect(isTrustedPushEndpoint('https://web.push.apple.com/Q12345')).toBe(true);
    expect(
      isTrustedPushEndpoint('https://wns2-bl2p.notify.windows.com/w/?token=xyz')
    ).toBe(true);
  });

  it('rejects non-HTTPS or arbitrary third-party/internal hosts', () => {
    expect(isTrustedPushEndpoint('http://fcm.googleapis.com/fcm/send/abc')).toBe(false);
    expect(isTrustedPushEndpoint('https://evil.example.com/hook')).toBe(false);
    expect(isTrustedPushEndpoint('https://169.254.169.254/latest/meta-data')).toBe(false);
    expect(isTrustedPushEndpoint('https://fcm.googleapis.com.evil.com/send')).toBe(false);
    expect(isTrustedPushEndpoint('not-a-url')).toBe(false);
  });
});

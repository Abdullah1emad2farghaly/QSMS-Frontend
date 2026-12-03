import { describe, expect, it } from 'vitest';

import { base64UrlToBytes, pushOwner, pushSupport, toSubscriptionBody } from './web-push';

describe('web push helpers', () => {
  it('decodes a base64url VAPID key, padding included', () => {
    // "hello" is aGVsbG8 in base64url (no padding).
    expect(Array.from(base64UrlToBytes('aGVsbG8'))).toEqual([104, 101, 108, 108, 111]);
    // - and _ stand for + and /.
    expect(Array.from(base64UrlToBytes('-_8'))).toEqual([251, 255]);
  });

  it('builds the API body from a browser subscription, or nothing when it is incomplete', () => {
    const subscription = (json: PushSubscriptionJSON) =>
      ({ toJSON: () => json }) as PushSubscription;
    expect(
      toSubscriptionBody(
        subscription({
          endpoint: 'https://push.example/abc',
          keys: { p256dh: 'p-key', auth: 'a-key' },
        }),
      ),
    ).toEqual({ endpoint: 'https://push.example/abc', keys: { p256dh: 'p-key', auth: 'a-key' } });
    expect(toSubscriptionBody(subscription({ endpoint: 'https://push.example/abc' }))).toBeNull();
  });

  it('remembers which account turned push on in this browser', () => {
    expect(pushOwner.get()).toBeNull();
    pushOwner.set('user-1');
    expect(pushOwner.get()).toBe('user-1');
    pushOwner.clear();
    expect(pushOwner.get()).toBeNull();
  });

  it('reports a browser without service workers as unsupported', () => {
    // jsdom has no service worker or Push API.
    expect(pushSupport()).toBe('unsupported');
  });
});

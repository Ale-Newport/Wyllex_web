import { afterEach, describe, expect, it, vi } from 'vitest';
import { isValidEmail, validateWaitlist } from '../src/lib/waitlist';
import { handleWaitlist, insertSignup, type Env } from '../functions/api/waitlist';
const env: Env = {
  DATABASE_URL:
    'postgresql://waitlist_writer:pw@ep-test-pooler.eu-west-2.aws.neon.tech/wyllex?sslmode=require',
};
const joined = () => vi.fn().mockResolvedValue('joined' as const);
function request(data: unknown, extra: RequestInit = {}) {
  return new Request('https://wyllex.com/api/waitlist', {
    method: 'POST',
    headers: { Origin: 'https://wyllex.com', 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
    ...extra,
  });
}
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
describe('waitlist validation', () => {
  it('normalizes addresses and limits campaign metadata', () => {
    expect(
      validateWaitlist({
        email: '  Student@Example.COM ',
        university: ' York ',
        utm_source: 'x'.repeat(300),
        referrer: 'https://private.example/path',
      }),
    ).toEqual({
      email: 'student@example.com',
      university: 'York',
      referrer: null,
      utm_source: 'x'.repeat(120),
      utm_medium: null,
      utm_campaign: null,
    });
  });
  it.each([
    'student',
    'a@b',
    'a..b@example.com',
    'a@.com',
    'a\n@example.com',
    '@university.ac.uk',
    'x'.repeat(65) + '@example.com',
  ])('rejects malformed address %s', (email) => expect(isValidEmail(email)).toBe(false));
  it.each(['you+law@university.ac.uk', "o'brien@example.com", 'user@example.co.uk'])(
    'accepts ordinary valid addresses %s',
    (email) => expect(isValidEmail(email)).toBe(true),
  );
  it('rejects malformed payloads and overly long university names', () => {
    expect(validateWaitlist(null)).toBeNull();
    expect(validateWaitlist({ email: 42 })).toBeNull();
    expect(validateWaitlist({ email: 'you@example.com', university: 'x'.repeat(161) })).toBeNull();
  });
});
describe('waitlist function', () => {
  it('gracefully reports missing environment without claiming success', async () => {
    const response = await handleWaitlist(request({ email: 'you@example.com' }), {}, vi.fn());
    expect(response.status).toBe(503);
    expect(((await response.json()) as { status: string }).status).toBe('error');
  });
  it('inserts the validated, normalized signup and nothing else', async () => {
    const insert = joined();
    const response = await handleWaitlist(
      request({ email: 'YOU@EXAMPLE.COM', university: ' York ', admin: true }),
      env,
      vi.fn(),
      insert,
    );
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ status: 'joined' });
    expect(insert).toHaveBeenCalledWith(env.DATABASE_URL, {
      email: 'you@example.com',
      university: 'York',
      referrer: null,
      utm_source: null,
      utm_medium: null,
      utm_campaign: null,
    });
  });
  it('refuses a connection string without TLS', async () => {
    const insert = joined();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const response = await handleWaitlist(
      request({ email: 'you@example.com' }),
      { DATABASE_URL: 'postgresql://u:p@db.example/wyllex' },
      vi.fn(),
      insert,
    );
    expect(response.status).toBe(502);
    expect(insert).not.toHaveBeenCalled();
  });
  it('handles duplicate emails and does not send another confirmation', async () => {
    const background = vi.fn();
    const response = await handleWaitlist(
      request({ email: 'you@example.com' }),
      { ...env, RESEND_API_KEY: 'test-resend' },
      background,
      vi.fn().mockResolvedValue('duplicate'),
    );
    expect(await response.json()).toEqual({ status: 'duplicate' });
    expect(background).not.toHaveBeenCalled();
  });
  it('does not expose a database error', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const response = await handleWaitlist(
      request({ email: 'you@example.com' }),
      env,
      vi.fn(),
      vi.fn().mockRejectedValue(new Error('secret database details')),
    );
    expect(response.status).toBe(502);
    expect(await response.text()).not.toContain('secret');
  });
  it('maps a Neon unique violation to duplicate and sends parameters, not SQL text', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ code: '23505', message: 'duplicate key value' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const data = validateWaitlist({ email: "o'brien@example.com" })!;
    expect(await insertSignup(env.DATABASE_URL!, data)).toBe('duplicate');
    const [url, options] = fetchMock.mock.calls[0];
    expect(new URL(String(url)).protocol).toBe('https:');
    const body = JSON.parse(options.body);
    expect(body.query).not.toContain('brien');
    expect(body.params[0]).toBe("o'brien@example.com");
  });
  it('isolates email delivery failure from a successful signup', async () => {
    const mock = vi.fn().mockResolvedValue(new Response('rejected', { status: 403 }));
    vi.stubGlobal('fetch', mock);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const jobs: Promise<unknown>[] = [];
    const response = await handleWaitlist(
      request({ email: 'you@example.com' }),
      { ...env, RESEND_API_KEY: 'test-resend' },
      (promise) => jobs.push(promise),
      joined(),
    );
    expect(response.status).toBe(201);
    await Promise.all(jobs);
    expect(mock).toHaveBeenCalledTimes(1);
  });
  it('rejects cross-origin requests, wrong methods and content types', async () => {
    expect(
      (
        await handleWaitlist(
          request(
            {},
            { headers: { Origin: 'https://other.example', 'Content-Type': 'application/json' } },
          ),
          env,
          vi.fn(),
        )
      ).status,
    ).toBe(403);
    expect(
      (await handleWaitlist(new Request('https://wyllex.com/api/waitlist'), env, vi.fn())).status,
    ).toBe(405);
    expect(
      (
        await handleWaitlist(
          request({}, { headers: { Origin: 'https://wyllex.com', 'Content-Type': 'text/plain' } }),
          env,
          vi.fn(),
        )
      ).status,
    ).toBe(415);
  });
  it('bounds request payloads and ignores honeypot submissions', async () => {
    const insert = joined();
    expect(
      (await handleWaitlist(request({ email: 'x'.repeat(5000) }), env, vi.fn(), insert)).status,
    ).toBe(400);
    expect(
      (
        await handleWaitlist(
          request({ email: 'bot@example.com', website: 'spam' }),
          env,
          vi.fn(),
          insert,
        )
      ).status,
    ).toBe(200);
    expect(insert).not.toHaveBeenCalled();
  });
});

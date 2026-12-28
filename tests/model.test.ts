import { afterEach, describe, expect, it, vi } from 'vitest';
import { GET, POST } from '../app/api/analyze/route';
import { askModel } from '../lib/model';

const messages = [{ id: 'm1', text: 'We need a loyalty card page. Call +91 98765 43210.' }];
const answer = (value: unknown) => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: typeof value === 'string' ? value : JSON.stringify(value) }] } }] }));
const good = { claims: [{ sentenceId: 'm1s1', excerpt: 'loyalty card page', statement: 'Add a loyalty card page' }] };
const post = (body: unknown, ip = '1.1.1.1') => POST(new Request('http://x/api/analyze', { method: 'POST', headers: { 'x-forwarded-for': ip }, body: JSON.stringify(body) }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('model call (simulated answers)', () => {
  it('masks phone numbers and keeps the key out of the address', async () => {
    const fetcher = vi.fn(async (_url: string, _init: RequestInit) => answer(good));
    const claims = await askModel(messages, 'test-key', 'test-model', fetcher);
    expect(claims[0]).toMatchObject({ key: 'ai-loyalty-card-page', source: 'ai', category: 'feature' });
    const [url, init] = fetcher.mock.calls[0];
    expect(url).not.toContain('test-key');
    expect(String(init.body)).not.toContain('98765');
  });
  it('retries once when the answer does not fit the schema', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(answer('not json')).mockResolvedValueOnce(answer(good));
    expect(await askModel(messages, 'k', 'm', fetcher)).toHaveLength(1);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it('gives up after two bad answers', async () => {
    await expect(askModel(messages, 'k', 'm', vi.fn(async () => answer({ claims: [{ excerpt: 1 }] })))).rejects.toThrow();
  });
});

describe('analyze route', () => {
  it('says when AI is not set up', async () => {
    vi.stubEnv('GEMINI_API_KEY', '');
    expect(await GET().json()).toEqual({ available: false });
    expect((await post({ messages })).status).toBe(503);
  });
  it('rejects bad input, hides failures and limits repeated calls', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'test-key');
    vi.stubGlobal('fetch', vi.fn(async () => new Response('secret detail', { status: 500 })));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect((await post({ messages: [] }, '2.2.2.2')).status).toBe(400);
    expect((await post({ messages: [{ id: 'm1', text: 'x'.repeat(10_001) }] }, '2.2.2.2')).status).toBe(400);
    const failed = await post({ messages }, '3.3.3.3');
    expect(failed.status).toBe(502);
    expect(await failed.text()).not.toContain('secret');
    for (let i = 0; i < 10; i += 1) await post({ messages: [] }, '4.4.4.4');
    expect((await post({ messages }, '4.4.4.4')).status).toBe(429);
  });
});

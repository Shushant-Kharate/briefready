import { askModel } from '@/lib/model';
import { RequestBody } from '@/lib/schema';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const LIMIT = 10;
const WINDOW = 60_000;
/** Per server instance only. Enough to slow down a script, not a full defence. */
const hits = new Map<string, number[]>();

function limited(ip: string): boolean {
  const now = Date.now();
  if (hits.size > 5000) hits.clear();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > LIMIT;
}

export function GET() {
  return Response.json({ available: Boolean(process.env.GEMINI_API_KEY) });
}

export async function POST(request: Request) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return Response.json({ error: 'AI is not set up on this server' }, { status: 503 });
  if (limited(request.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'local')) {
    return Response.json({ error: 'Too many requests. Try again in a minute' }, { status: 429 });
  }
  const body = RequestBody.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: 'The message is empty or too long' }, { status: 400 });
  try {
    return Response.json({ claims: await askModel(body.data.messages, key, process.env.GEMINI_MODEL || 'gemini-flash-latest') });
  } catch (error) {
    // Never log the message itself.
    console.error('analyze failed:', error instanceof Error ? error.name : 'unknown');
    return Response.json({ error: 'The AI did not answer' }, { status: 502 });
  }
}

import { json } from '@/lib/http';
import { listOperators } from '@/lib/trips';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const operators = await listOperators();
  return json({ operators });
}

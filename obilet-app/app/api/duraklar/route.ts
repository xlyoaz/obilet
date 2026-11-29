import { NextRequest } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import { json } from '@/lib/http';
import { fetchLocations, type RawLocation } from '@/lib/obilet';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

interface LocRow {
  id: number;
  name: string;
  type: string;
  parent: number | null;
  kw: string;
}

/** Turkish normalisation: dotted/dotless i, cedilla, breve, etc. */
function fold(input: string): string {
  return input
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .replace(/ş/g, 's')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/â/g, 'a')
    .replace(/\s+/g, ' ')
    .trim();
}

let cachedRows: LocRow[] | null = null;

/**
 * Location list for the ZIP's autocomplete. Prefers the live obilet tree
 * (authoritative ids, so journeys always resolve); falls back to the snapshot
 * bundled at build time when the upstream is unreachable.
 */
async function loadRows(): Promise<LocRow[]> {
  if (cachedRows) return cachedRows;

  const live = await fetchLocations();
  if (live && live.length > 0) {
    const rows: LocRow[] = live
      .filter((row: RawLocation) => row['reference-country'] === 'TR' && (row.type === 'City' || row.type === 'Town'))
      .map((row) => ({
        id: row.id,
        name: row.name,
        type: row.type,
        parent: row['parent-id'] ?? null,
        kw: (row.keywords ?? '').slice(0, 240),
      }));
    if (rows.length > 0) {
      cachedRows = rows;
      return rows;
    }
  }

  const file = path.join(process.cwd(), 'public', 'mirror', 'data', 'tr-locations.json');
  const raw = await fs.readFile(file, 'utf8').catch(() => '[]');
  const rows = JSON.parse(raw) as LocRow[];
  cachedRows = rows;
  return rows;
}

/**
 * Contract used by mirror-location.js:
 *   POST { query, page, element } → { items: [{ id, text, display }] }
 * `text` is "City - Region" so the template's split('-') renders hub + region.
 */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const query = fold(String(body.query ?? ''));
  const element = String(body.element ?? '');
  const page = Math.max(1, Number(body.page ?? 1));
  const perPage = 10;

  const rows = await loadRows();
  if (query.length === 0) {
    // Default suggestions: the busiest departure hubs, in obilet's order.
    const preferred = ['İstanbul Avrupa', 'İstanbul Anadolu', 'Ankara', 'İzmir', 'Bursa', 'Antalya'];
    const items = preferred
      .map((name) => rows.find((row) => row.name === name))
      .filter((row): row is LocRow => Boolean(row))
      .map((row) => ({ id: String(row.id), text: row.name, display: row.name }));
    return json({ items });
  }

  const scored = rows
    .map((row) => {
      const name = fold(row.name);
      const keywords = fold(row.kw);
      let score = 0;
      if (name === query) score = 1000;
      else if (name.startsWith(query)) score = 800 - (name.length - query.length);
      else if (name.includes(query)) score = 600 - name.indexOf(query);
      else if (keywords.includes(query)) score = 400;
      if (row.type === 'Town') score += 15; // towns are bookable hubs, cities are regions
      return { row, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.row.name.localeCompare(b.row.name, 'tr'));

  const start = (page - 1) * perPage;
  const items = scored.slice(start, start + perPage).map(({ row }) => {
    const parent = row.parent ? rows.find((r) => r.id === row.parent) : null;
    const label = parent && parent.name !== row.name ? `${row.name} - ${parent.name}` : row.name;
    return { id: String(row.id), text: label, display: label };
  });

  if (items.length === 0 && page === 1) {
    return json({ items: [], element, empty: true });
  }
  return json({ items, element, page });
}

export async function GET() {
  const rows = await loadRows();
  return json({ count: rows.length });
}

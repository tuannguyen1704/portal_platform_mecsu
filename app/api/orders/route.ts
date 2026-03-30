export const dynamic = 'force-dynamic';
export const maxDuration = 60;

import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';

type OrdersCacheStore = { data: any[] | null; updatedAt: number; signature: string };
const ordersCache = ((globalThis as any).__ordersCache ??= {
  data: null,
  updatedAt: 0,
  signature: '',
}) as OrdersCacheStore;
const CACHE_TTL = 1000 * 60 * 60 * 24; // 24 hours
const DEFAULT_LIMIT = 10000;

async function loadData(signature: string): Promise<any[]> {
  const dataDir = path.join(process.cwd(), 'backend', 'data');
  const allFiles = await fs.readdir(dataDir);
  const outputFiles = allFiles
    .filter((name) => /^output(?: \(\d+\))?\.json$/i.test(name))
    .sort((a, b) => {
      const num = (s: string) => {
        if (s === 'output.json') return 0;
        const m = s.match(/^output \((\d+)\)\.json$/i);
        return m ? Number(m[1]) : Number.MAX_SAFE_INTEGER;
      };
      return num(a) - num(b);
    });

  let combined: any[] = [];
  const selectedFiles = outputFiles.filter((name) => name.toLowerCase() === 'output.json');

  for (const filename of selectedFiles) {
    const filePath = path.join(dataDir, filename);
    try {
      const fileContent = await fs.readFile(filePath, 'utf-8');
      const json = JSON.parse(fileContent);
      if (Array.isArray(json)) {
        combined = combined.concat(json);
      } else if (json && Array.isArray(json.data)) {
        combined = combined.concat(json.data);
      }
    } catch (err) {
      // file doesn't exist, ignore
    }
  }

  const customerRecency: Record<string, {first: number, last: number, line?: string}> = {};
  const globalCohorts: Record<string, number> = {};
  const now = Date.now();

  const parseOrderDate = (raw: unknown): number | null => {
    if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) return raw;
    if (typeof raw === 'string') {
      const n = Number(raw);
      if (Number.isFinite(n) && n > 0) return n;
      const t = Date.parse(raw);
      if (Number.isFinite(t)) return t;
    }
    return null;
  };

  combined.forEach(row => {
    const org = row.organization_name || 'Unknown';
    const d = parseOrderDate(row.order_date);
    if (!d) return;
    if (!customerRecency[org]) {
      customerRecency[org] = { first: d, last: d };
    } else {
      if (d < customerRecency[org].first) customerRecency[org].first = d;
      if (d > customerRecency[org].last) customerRecency[org].last = d;
    }

    if (org !== 'Unknown') {
      if (!globalCohorts[org] || d < globalCohorts[org]) {
        globalCohorts[org] = d;
      }
    }
  });

  const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;
  const SIX_MONTHS = 180 * 24 * 60 * 60 * 1000;
  const TWELVE_MONTHS = 365 * 24 * 60 * 60 * 1000;

  for (let org in customerRecency) {
    const stats = customerRecency[org];
    const timeSinceLast = now - stats.last;
    const timeSinceFirst = now - stats.first;

    let line = 'MM';
    if (timeSinceLast <= THIRTY_DAYS) {
      if (timeSinceFirst <= THIRTY_DAYS) {
        line = 'M00';
      } else {
        line = 'M1';
      }
    } else if (timeSinceLast <= SIX_MONTHS) {
      line = 'M6';
    } else if (timeSinceLast <= TWELVE_MONTHS) {
      line = 'MB';
    }
    stats.line = line;
  }

  combined.forEach(row => {
    const org = row.organization_name || 'Unknown';
    row.ComputedLine = customerRecency[org] ? customerRecency[org].line : 'Chưa gán';
    row.FirstOrderDate = globalCohorts[org] || null;
  });

  return combined;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get('page') ?? '1', 10));
    const limit = Math.min(50000, Math.max(1, parseInt(searchParams.get('limit') ?? String(DEFAULT_LIMIT), 10)));

    const dataDir = path.join(process.cwd(), 'backend', 'data');
    const allFiles = await fs.readdir(dataDir);
    const outputFiles = allFiles
      .filter((name) => /^output(?: \(\d+\))?\.json$/i.test(name))
      .sort((a, b) => {
        const num = (s: string) => {
          if (s === 'output.json') return 0;
          const m = s.match(/^output \((\d+)\)\.json$/i);
          return m ? Number(m[1]) : Number.MAX_SAFE_INTEGER;
        };
        return num(a) - num(b);
      });

    const stats = await Promise.all(
      outputFiles.map(async (filename) => {
        const st = await fs.stat(path.join(dataDir, filename));
        return `${filename}:${st.mtimeMs}`;
      })
    );
    const signature = stats.join('|');

    if (
      ordersCache.data &&
      Date.now() - ordersCache.updatedAt < CACHE_TTL &&
      ordersCache.signature === signature
    ) {
      const total = ordersCache.data.length;
      const start = (page - 1) * limit;
      const end = start + limit;
      const pageData = ordersCache.data.slice(start, end);
      return NextResponse.json({
        success: true,
        count: pageData.length,
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        cached: true,
        data: pageData,
      });
    }

    const combined = await loadData(signature);
    ordersCache.data = combined;
    ordersCache.updatedAt = Date.now();
    ordersCache.signature = signature;

    const total = combined.length;
    const start = (page - 1) * limit;
    const end = start + limit;
    const pageData = combined.slice(start, end);

    return NextResponse.json({
      success: true,
      count: pageData.length,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      cached: false,
      data: pageData,
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

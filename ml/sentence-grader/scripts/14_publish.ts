// Publish a converted Core ML model to Supabase Storage grader-models/<version>/ and update latest.json (spec 7.13).
// Usage: tsx scripts/14_publish.ts <version>
import fs from 'node:fs';
import path from 'node:path';
import { config, p } from '../src/lib';

const BUCKET = 'grader-models';
const PASS_MARKER = /^Release gate: PASS$/m;
// When version === run, out/<run>/ also contains training and handoff files that must never go to the public bucket.
const SKIP_TOP = new Set(['handoff', 'best', 'run.json', 'metrics.jsonl', 'thresholds.json', '.DS_Store']);

function fail(msg: string): never {
  process.stderr.write(`ERROR: ${msg}\n`);
  process.exit(1);
}

function walkFiles(dir: string, relPrefix = ''): string[] {
  const out: string[] = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1));
  for (const entry of entries) {
    if (entry.name === '.DS_Store') continue;
    if (!relPrefix && SKIP_TOP.has(entry.name)) continue;
    const rel = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full, rel));
    else if (entry.isFile()) out.push(rel);
  }
  return out;
}

function contentTypeFor(rel: string): string {
  if (rel.endsWith('.json')) return 'application/json';
  if (rel.endsWith('.txt') || rel.endsWith('.md')) return 'text/plain; charset=utf-8';
  return 'application/octet-stream';
}

async function uploadObject(
  baseUrl: string,
  serviceKey: string,
  objectPath: string,
  body: Uint8Array<ArrayBuffer> | string,
  contentType: string,
  upsert: boolean,
): Promise<void> {
  const encoded = objectPath.split('/').map(encodeURIComponent).join('/');
  const url = `${baseUrl}/storage/v1/object/${BUCKET}/${encoded}`;
  const headers: Record<string, string> = {
    Authorization: `Bearer ${serviceKey}`,
    apikey: serviceKey,
    'Content-Type': contentType,
  };
  if (upsert) headers['x-upsert'] = 'true';
  const res = await fetch(url, { method: 'POST', headers, body });
  if (!res.ok) {
    const detail = (await res.text()).slice(0, 500);
    throw new Error(`Upload failed (${res.status} ${res.statusText}) for ${BUCKET}/${objectPath}: ${detail}`);
  }
}

async function main(): Promise<void> {
  const version = process.argv[2];
  if (!version || !/^[A-Za-z0-9._-]+$/.test(version)) {
    fail('Usage: tsx scripts/14_publish.ts <version> (letters, digits, ., _, - only)');
  }

  const reportPath = p(path.join(config.paths.reports, `eval-${version}.md`));
  if (!fs.existsSync(reportPath)) {
    fail(`Core ML eval report not found: ${path.relative(p('.'), reportPath)}. Run 13_evaluate.py first.`);
  }
  const report = fs.readFileSync(reportPath, 'utf8');
  if (!PASS_MARKER.test(report)) {
    fail(`Release gate did not pass in ${path.relative(p('.'), reportPath)} (missing "Release gate: PASS").`);
  }

  const outDir = p(path.join('out', version));
  if (!fs.existsSync(outDir) || !fs.statSync(outDir).isDirectory()) {
    fail(`Model output directory not found: ${path.relative(p('.'), outDir)}`);
  }
  const manifestPath = path.join(outDir, 'manifest.json');
  if (!fs.existsSync(manifestPath)) {
    fail(`manifest.json not found in ${path.relative(p('.'), outDir)}`);
  }
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as { minAppVersion?: unknown };
  if (typeof manifest.minAppVersion !== 'string' || !manifest.minAppVersion) {
    fail(`manifest.json is missing a string minAppVersion`);
  }

  const rawUrl = process.env.SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_KEY?.trim();
  if (!rawUrl || !serviceKey) {
    fail('SUPABASE_URL and SUPABASE_SERVICE_KEY must be set in the environment.');
  }
  const baseUrl = rawUrl.replace(/\/+$/, '');

  const files = walkFiles(outDir);
  // Upload manifest.json last among version files so all assets exist before it appears.
  const ordered = [...files.filter((f) => f !== 'manifest.json'), 'manifest.json'];
  for (const rel of ordered) {
    const data = new Uint8Array(fs.readFileSync(path.join(outDir, rel)));
    await uploadObject(baseUrl, serviceKey, `${version}/${rel}`, data, contentTypeFor(rel), false);
    console.log(`uploaded ${BUCKET}/${version}/${rel} (${data.byteLength} bytes)`);
  }

  // latest.json fields per spec §3.6, §7.13 and §8.
  const manifestUrl = `${baseUrl}/storage/v1/object/public/${BUCKET}/${encodeURIComponent(version)}/manifest.json`;
  const latest = {
    version,
    manifestUrl,
    minAppVersion: manifest.minAppVersion,
    paused: false,
  };
  await uploadObject(baseUrl, serviceKey, 'latest.json', JSON.stringify(latest, null, 2) + '\n', 'application/json', true);
  console.log(`updated ${BUCKET}/latest.json -> ${version}`);
  console.log(`Tag this release with:\n  git tag grader-${version}`);
}

main().catch((err) => {
  process.stderr.write(`ERROR: ${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
});

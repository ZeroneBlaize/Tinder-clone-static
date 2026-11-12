import fs from 'node:fs';
import path from 'node:path';

const ALLOWED_EXPRESSIONS = [
  'MIT',
  'ISC',
  'BSD-2-Clause',
  'BSD-3-Clause',
  'Apache-2.0',
  '0BSD',
  'BlueOak-1.0.0',
  'CC-BY-4.0',
  'CC0-1.0',
  'Python-2.0',
  'Unlicense',
  'WTFPL',
  'MPL-2.0',
];

function isPermissive(license) {
  if (!license || typeof license !== 'string') return false;
  const cleaned = license.trim();
  if (ALLOWED_EXPRESSIONS.includes(cleaned)) return true;
  if (cleaned.includes(' OR ')) {
    const parts = cleaned
      .replace(/[()]/g, '')
      .split(/\s+OR\s+/)
      .map((s) => s.trim());
    return parts.some((p) => ALLOWED_EXPRESSIONS.includes(p));
  }
  return false;
}

const lockPaths = [
  path.resolve('package-lock.json'),
  path.resolve('server/package-lock.json'),
  path.resolve('client/package-lock.json'),
  path.resolve('mobile/package-lock.json'),
].filter((p) => fs.existsSync(p));

if (lockPaths.length === 0) {
  console.error('No package-lock.json files found to audit.');
  process.exit(1);
}

const seen = new Map();
const violations = [];

function detectLicenseFromDisk(lockPath, pkgPath) {
  const pkgDir = path.join(path.dirname(lockPath), pkgPath);
  const candidate = path.join(pkgDir, 'LICENSE');
  if (fs.existsSync(candidate)) {
    const text = fs.readFileSync(candidate, 'utf8');
    if (text.includes('Permission is hereby granted, free of charge')) {
      return 'MIT';
    }
  }
  const pkgJsonPath = path.join(pkgDir, 'package.json');
  if (fs.existsSync(pkgJsonPath)) {
    const pkgJson = JSON.parse(fs.readFileSync(pkgJsonPath, 'utf8'));
    const raw =
      pkgJson.license ??
      (Array.isArray(pkgJson.licenses) ? pkgJson.licenses[0]?.type : undefined);
    if (typeof raw === 'string') {
      return raw.trim() === 'Apache 2.0' ? 'Apache-2.0' : raw.trim();
    }
  }
  return null;
}

for (const lockPath of lockPaths) {
  const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
  const pkgs = lock.packages ?? {};
  for (const [pkgPath, meta] of Object.entries(pkgs)) {
    if (!pkgPath) continue;
    const nameMatch = pkgPath.match(/node_modules\/(.+)$/);
    const pkgName = nameMatch ? nameMatch[1] : pkgPath;
    const key = `${pkgName}@${meta.version ?? 'unknown'}`;
    if (seen.has(key)) continue;
    const lic = meta.license ?? detectLicenseFromDisk(lockPath, pkgPath);
    seen.set(key, lic ?? 'UNKNOWN');
    if (!isPermissive(lic)) {
      violations.push({ pkg: key, license: lic ?? 'UNKNOWN', lockPath });
    }
  }
}

if (violations.length > 0) {
  console.error('License check FAILED for packages:');
  for (const v of violations) {
    console.error(`  - ${v.pkg}: ${v.license} (${path.relative(process.cwd(), v.lockPath)})`);
  }
  process.exit(1);
}

const counts = {};
for (const lic of seen.values()) {
  counts[lic] = (counts[lic] ?? 0) + 1;
}
console.log(`Scanned ${seen.size} unique installed packages across workspace.`);
for (const [lic, count] of Object.entries(counts).sort((a, b) => b[1] - a[1])) {
  console.log(`  ${lic}: ${count}`);
}
console.log('\nLicense audit PASSED: all dependencies use permissive/approved OSS licenses.');

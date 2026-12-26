'use strict';

/**
 * EnzymeFold - Project Check Script
 * Validates: syntax of all JS files, zero external runtime URLs, .nojekyll exists.
 * Run with: node scripts/check.js
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');

let errors = 0;
let warnings = 0;

function error(msg) {
  console.error(`  ERROR: ${msg}`);
  errors++;
}

function warn(msg) {
  console.warn(`  WARN: ${msg}`);
  warnings++;
}

function ok(msg) {
  console.log(`  OK: ${msg}`);
}

// ---- Check 1: Syntax of all JS files ----
console.log('\n[1/4] Checking JS syntax...');

function findJSFiles(dir, files = []) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === '.git') continue;
      findJSFiles(full, files);
    } else if (entry.name.endsWith('.js')) {
      files.push(full);
    }
  }
  return files;
}

const jsFiles = findJSFiles(ROOT);
for (const file of jsFiles) {
  const rel = path.relative(ROOT, file);
  try {
    execSync(`node --check "${file}"`, { stdio: 'pipe' });
    ok(`Syntax: ${rel}`);
  } catch (err) {
    error(`Syntax error in ${rel}: ${err.stderr?.toString() || err.message}`);
  }
}

// ---- Check 2: Zero external runtime URLs ----
console.log('\n[2/4] Checking for external runtime URLs...');

const RUNTIME_FILES = [
  'index.html',
  'styles.css',
  'app.js',
  'sw.js',
  'bundle.js',
  'manifest.json',
];

// Patterns that indicate external runtime dependencies
const EXTERNAL_PATTERNS = [
  { pattern: /https?:\/\/(?!github\.com\/draarivpatel-ui|www\.w3\.org|localhost|127\.0\.0\.1)/gi, name: 'HTTP(S) URL' },
  { pattern: /cdn\./gi, name: 'CDN reference' },
  { pattern: /unpkg\./gi, name: 'unpkg reference' },
  { pattern: /jsdelivr\./gi, name: 'jsDelivr reference' },
  { pattern: /cdnjs\./gi, name: 'cdnjs reference' },
  { pattern: /googleapis\./gi, name: 'Google APIs reference' },
  { pattern: /@import\s+url\(['"]?https?:/gi, name: 'CSS @import from URL' },
  { pattern: /<script[^>]+src=['"]https?:/gi, name: 'External script tag' },
  { pattern: /<link[^>]+href=['"]https?:/gi, name: 'External link tag' },
  { pattern: /fetch\(['"]https?:/gi, name: 'External fetch call' },
  { pattern: /XMLHttpRequest/gi, name: 'XMLHttpRequest usage' },
];

// Allowed URLs (documentation, namespace, etc.)
const ALLOWED_URLS = [
  'https://github.com/draarivpatel-ui/enzymefold',
  'https://aariv.xyz/enzymefold/',
  'http://www.w3.org/2000/svg', // SVG namespace, not a network request
  'https://biodiscovery.devpost.com/', // hackathon reference in docs only
];

for (const file of RUNTIME_FILES) {
  const filePath = path.join(ROOT, file);
  if (!fs.existsSync(filePath)) {
    warn(`File not found: ${file}`);
    continue;
  }

  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split('\n');

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    for (const { pattern, name } of EXTERNAL_PATTERNS) {
      // Reset regex lastIndex for global patterns
      pattern.lastIndex = 0;
      let match;
      while ((match = pattern.exec(line)) !== null) {
        const url = match[0];
        const isAllowed = ALLOWED_URLS.some((allowed) => url.includes(allowed) || line.includes(allowed));
        if (!isAllowed) {
          error(`${file}:${i + 1}: ${name} detected: ${url}`);
        }
      }
    }
  }
  ok(`No external URLs: ${file}`);
}

// ---- Check 3: .nojekyll exists and is 0 bytes ----
console.log('\n[3/4] Checking .nojekyll...');

const nojekyllPath = path.join(ROOT, '.nojekyll');
if (!fs.existsSync(nojekyllPath)) {
  error('.nojekyll file is missing');
} else {
  const stats = fs.statSync(nojekyllPath);
  if (stats.size !== 0) {
    error(`.nojekyll should be 0 bytes, found ${stats.size} bytes`);
  } else {
    ok('.nojekyll exists and is 0 bytes');
  }
}

// ---- Check 4: Required files exist ----
console.log('\n[4/4] Checking required files...');

const REQUIRED_FILES = [
  'index.html',
  'styles.css',
  'app.js',
  'sw.js',
  'manifest.json',
  'bundle.js',
  'package.json',
  'LICENSE',
  'README.md',
  'DEVPOST_SUBMISSION_PACK.md',
  '.nojekyll',
  'src/aa-table.js',
  'src/sequence.js',
  'src/kinetics.js',
  'src/presets.js',
  'src/export.js',
];

for (const file of REQUIRED_FILES) {
  const filePath = path.join(ROOT, file);
  if (fs.existsSync(filePath)) {
    ok(`Exists: ${file}`);
  } else {
    error(`Missing required file: ${file}`);
  }
}

// ---- Summary ----
console.log('\n' + '='.repeat(50));
if (errors === 0 && warnings === 0) {
  console.log('ALL CHECKS PASSED');
  process.exit(0);
} else if (errors === 0) {
  console.log(`CHECKS PASSED with ${warnings} warning(s)`);
  process.exit(0);
} else {
  console.log(`CHECKS FAILED: ${errors} error(s), ${warnings} warning(s)`);
  process.exit(1);
}

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { reviewChanges, formatReview } from '../lib/review.js';

const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: 'pipe', env: { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: process.platform === 'win32' ? 'NUL' : '/dev/null' } });
async function repo(t) {
  const dir = await mkdtemp(path.join(tmpdir(), 'pimordial-review-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  git(dir, 'init', '-q');
  return dir;
}

test('reports staged and unstaged whitespace problems without exposing source, and preserves state', async t => {
  const dir = await repo(t);
  await writeFile(path.join(dir, 'staged.txt'), 'SECRET_STAGED  \n');
  git(dir, 'add', 'staged.txt');
  await writeFile(path.join(dir, 'staged.txt'), 'SECRET_UNSTAGED  \n');
  await writeFile(path.join(dir, 'untracked.txt'), 'SECRET_UNTRACKED  \n');
  const before = git(dir, 'status', '--porcelain');
  const report = await reviewChanges(dir);
  const text = formatReview(report);
  assert.equal(report.staged.status, 'issues');
  assert.equal(report.unstaged.status, 'issues');
  assert.match(text, /staged\.txt/);
  assert.match(text, /\?\? untracked\.txt/);
  assert(!text.includes('SECRET_'));
  assert.match(text, /Untracked and ignored files are not checked/);
  assert.equal(git(dir, 'status', '--porcelain'), before);
  assert.equal(await readFile(path.join(dir, 'staged.txt'), 'utf8'), 'SECRET_UNSTAGED  \n');
});

test('clean and untracked only: says untracked files are not checked', async t => {
  const dir = await repo(t);
  await writeFile(path.join(dir, 'new.txt'), 'bad whitespace  \n');
  const report = await reviewChanges(dir);
  assert.equal(report.staged.status, 'clean');
  assert.equal(report.unstaged.status, 'clean');
  assert.match(formatReview(report), /\?\? new.txt/);
  assert.match(formatReview(report), /Untracked and ignored files are not checked/);
});

test('reports missing repository instead of treating it as clean', async t => {
  const dir = await mkdtemp(path.join(tmpdir(), 'pimordial-notgit-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const result = await reviewChanges(dir);
  assert.equal(result.status, 'error');
  assert.match(formatReview(result), /unavailable/i);
});

test('detects conflict markers in staged changes on an unborn branch', async t => {
  const dir = await repo(t);
  await writeFile(path.join(dir, 'conflict.txt'), '<<<<<<< HEAD\ncontent\n=======\nother\n>>>>>>> branch\n');
  git(dir, 'add', 'conflict.txt');
  const report = await reviewChanges(dir);
  assert.equal(report.staged.status, 'issues');
  assert.match(formatReview(report), /conflict marker/i);
});

test('reports root changes even when invoked from a nested directory', async t => {
  const { mkdir } = await import('node:fs/promises');
  const dir = await repo(t);
  await mkdir(path.join(dir, 'sub'));
  await writeFile(path.join(dir, 'root.txt'), 'bad  \n');
  git(dir, 'add', 'root.txt');
  const report = await reviewChanges(path.join(dir, 'sub'));
  assert.equal(report.staged.status, 'issues');
  assert.match(formatReview(report), /root\.txt/);
});

test('indicates when Git status output has been truncated', async t => {
  const dir = await repo(t);
  await Promise.all(Array.from({ length: 60 }, (_, i) => writeFile(path.join(dir, `file${i}.txt`), '')));
  const report = await reviewChanges(dir);
  assert.equal(report.changes.truncated, true);
  assert.match(formatReview(report), /output truncated/);
});

test('reports whitespace findings when Git autocrlf would emit conversion warnings', async t => {
  const dir = await repo(t);
  git(dir, 'config', 'core.autocrlf', 'true');
  await writeFile(path.join(dir, 'file.txt'), 'first  \n');
  git(dir, 'add', 'file.txt');
  await writeFile(path.join(dir, 'file.txt'), 'second  \n');
  const report = await reviewChanges(dir);
  assert.equal(report.staged.status, 'issues');
  assert.equal(report.unstaged.status, 'issues');
});

test('honors cancellation instead of reporting an interrupted review as clean', async t => {
  const dir = await repo(t);
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(reviewChanges(dir, { signal: controller.signal }), { name: 'AbortError' });
});

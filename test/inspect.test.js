import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { inspectProject, formatReport } from '../lib/inspect.js';

async function fixture(t) {
  const dir = await mkdtemp(path.join(tmpdir(), 'pimordial-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

test('detects scripts and never executes them or reads secret contents', async t => {
  const dir = await fixture(t);
  await writeFile(path.join(dir, 'package.json'), JSON.stringify({ scripts: { test: 'exit 42', build: 'echo build' } }));
  await writeFile(path.join(dir, '.env'), 'TOP_SECRET_VALUE');
  await writeFile(path.join(dir, 'pnpm-lock.yaml'), '');
  await mkdir(path.join(dir, 'node_modules'));
  const report = await inspectProject(dir);
  assert.deepEqual(report.suggestions, ['pnpm run test', 'pnpm run build']);
  assert(!formatReport(report).includes('TOP_SECRET_VALUE'));
  assert(!report.topLevel.includes('node_modules/'));
});

test('handles malformed metadata and empty non-git projects', async t => {
  const dir = await fixture(t);
  let report = await inspectProject(dir);
  assert.equal(report.suggestions.length, 0);
  assert.match(report.git, /unavailable/);
  await writeFile(path.join(dir, 'package.json'), '{bad');
  report = await inspectProject(dir);
  assert.equal(report.warnings.length, 1);
});

test('detects language-specific checks without claiming they passed', async t => {
  const dir = await fixture(t);
  await writeFile(path.join(dir, 'Cargo.toml'), '');
  await writeFile(path.join(dir, 'go.mod'), '');
  const report = await inspectProject(dir);
  assert.deepEqual(report.suggestions, ['cargo test', 'go test ./...']);
  assert.match(formatReport(report), /Possible checks/);
});

test('skips symlinked and oversized package metadata', async t => {
  const { symlink } = await import('node:fs/promises');
  const dir = await fixture(t);
  const target = path.join(dir, 'target.txt');
  await writeFile(target, '{"scripts":{"test":"run"}}');
  try { await symlink(target, path.join(dir, 'package.json')); }
  catch (error) { if (process.platform === 'win32' && error.code === 'EPERM') return t.skip('Symlink privilege required'); throw error; }
  let report = await inspectProject(dir);
  assert.match(report.warnings.join(' '), /symbolic link/);
  assert.equal(report.suggestions.length, 0);
  await rm(path.join(dir, 'package.json'));
  await writeFile(path.join(dir, 'package.json'), 'x'.repeat(256 * 1024 + 1));
  report = await inspectProject(dir);
  assert.match(report.warnings.join(' '), /exceeds/);
});

test('warns about conflicting lockfiles and respects declared package manager', async t => {
  const dir = await fixture(t);
  await writeFile(path.join(dir, 'package-lock.json'), '');
  await writeFile(path.join(dir, 'yarn.lock'), '');
  await writeFile(path.join(dir, 'package.json'), '{"scripts":{"test":"test"}}');
  let report = await inspectProject(dir);
  assert.equal(report.suggestions.length, 0);
  assert.match(report.warnings.join(' '), /Multiple lockfiles/);
  await writeFile(path.join(dir, 'package.json'), '{"packageManager":"yarn@4.0.0","scripts":{"test":"test"}}');
  report = await inspectProject(dir);
  assert.deepEqual(report.suggestions, ['yarn run test']);
});

test('escapes terminal control characters in displayed filenames', async t => {
  if (process.platform === 'win32') return t.skip('Windows forbids these filenames');
  const dir = await fixture(t);
  await writeFile(path.join(dir, 'file\x1b[31m'), '');
  assert(!formatReport(await inspectProject(dir)).includes('\x1b'));
});

test('recognizes JVM builds and picks platform-specific wrappers without executing them', async t => {
  const dir = await fixture(t);
  for (const name of ['pom.xml', 'mvnw', 'mvnw.cmd', 'settings.gradle.kts', 'gradlew', 'gradlew.bat']) {
    await writeFile(path.join(dir, name), 'not executable');
  }
  const report = await inspectProject(dir);
  assert(report.suggestions.includes(process.platform === 'win32' ? '.\\mvnw.cmd test' : './mvnw test'));
  assert(report.suggestions.includes(process.platform === 'win32' ? '.\\gradlew.bat test' : './gradlew test'));
});

test('recognizes .NET projects without suggesting an ambiguous target', async t => {
  const dir = await fixture(t);
  await writeFile(path.join(dir, 'project.csproj'), '');
  let report = await inspectProject(dir);
  assert(report.detected.some(x => x.label === '.NET'));
  assert(report.suggestions.includes('dotnet test'));
  await writeFile(path.join(dir, 'other.fsproj'), '');
  report = await inspectProject(dir);
  assert(!report.suggestions.includes('dotnet test'));
  assert.match(report.warnings.join(' '), /Multiple .NET/);
});

test('discovers explicit unit and end-to-end Node scripts but ignores arbitrary names', async t => {
  const dir = await fixture(t);
  await writeFile(path.join(dir, 'package.json'), JSON.stringify({ scripts: { 'test:unit': 'unit', 'test:e2e': 'e2e', 'type-check': 'check', arbitrary: 'ignored' } }));
  const report = await inspectProject(dir);
  assert.deepEqual(report.suggestions, ['npm run test:unit', 'npm run test:e2e', 'npm run type-check']);
});

test('inspects subprojects without assuming npm in a workspace', async t => {
  const { resolveProjectDirectory } = await import('../lib/inspect.js');
  const dir = await fixture(t);
  await mkdir(path.join(dir, 'packages', 'app'), { recursive: true });
  await writeFile(path.join(dir, 'packages', 'app', 'package.json'), '{"scripts":{"test":"test"}}');
  const target = await resolveProjectDirectory(dir, 'packages/app');
  assert.equal(target.nested, true);
  let report = await inspectProject(target.directory, target);
  assert.deepEqual(report.suggestions, []);
  assert.match(report.warnings.join(' '), /workspace root/);
  await writeFile(path.join(dir, 'packages', 'app', 'package.json'), '{"packageManager":"pnpm@9.0.0","scripts":{"test":"test"}}');
  report = await inspectProject(target.directory, target);
  assert.deepEqual(report.suggestions, ['pnpm run test']);
  assert.equal((await resolveProjectDirectory(dir)).nested, false);
});

test('rejects absolute paths, traversal, files and symlinks outside the workspace', async t => {
  const { resolveProjectDirectory } = await import('../lib/inspect.js');
  const { symlink } = await import('node:fs/promises');
  const dir = await fixture(t);
  const external = await fixture(t);
  await writeFile(path.join(dir, 'file.txt'), '');
  for (const value of ['../other', '/absolute', 'C:\\elsewhere', 'C:relative', 'file.txt', '.git', 'a\0b']) {
    await assert.rejects(resolveProjectDirectory(dir, value));
  }
  try { await symlink(external, path.join(dir, 'link'), 'dir'); }
  catch (error) { if (process.platform === 'win32' && error.code === 'EPERM') return t.skip('Symlink privilege required'); throw error; }
  await assert.rejects(resolveProjectDirectory(dir, 'link'), /within the workspace/);
});

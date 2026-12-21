import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { piCommand } from '../eval/pi-process.js';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const bin = process.env.PI_BIN;
test('real Pi installs, loads package resources over RPC, and removes it', { skip: !bin && 'Set PI_BIN to a Pi executable' }, async t => {
  const home = await mkdtemp(join(tmpdir(), 'pimordial e2e -'));
  t.after(() => rm(home, { recursive: true, force: true }));
  const env = { ...process.env, PI_CODING_AGENT_DIR: join(home, 'agent'), PI_OFFLINE: '1', HOME: home, USERPROFILE: home };
  const run = (args, input) => {
    const pi = piCommand(bin, args);
    const result = spawnSync(pi.command, pi.args, { cwd: home, env, input, encoding: 'utf8', timeout: 20000 });
    assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}\n${result.error || ''}`);
    return result;
  };
  run(['install', root]);
  assert.match(run(['list']).stdout, /PiMordial|pimordial/i);
  const rpc = run(['--mode', 'rpc', '--no-session'], '{"id":"commands","type":"get_commands"}\n');
  const response = rpc.stdout.split('\n').filter(Boolean).map(line => JSON.parse(line)).find(line => line.id === 'commands');
  assert.equal(response.success, true);
  assert(response.data.commands.some(c => c.name === 'pimordial' && c.source === 'extension'));
  assert(response.data.commands.some(c => c.name === 'pimordial-review' && c.source === 'extension'));
  assert(response.data.commands.some(c => c.name === 'skill:engineering' && c.source === 'skill'));
  assert(response.data.commands.some(c => c.name === 'skill:interface-craft' && c.source === 'skill'));
  for (const name of ['pimordial-audit', 'pimordial-verify', 'pimordial-build']) {
    assert(response.data.commands.some(c => c.name === name && c.source === 'prompt'));
  }
  assert.doesNotMatch(rpc.stderr, /extension.*error|failed to load/i);
  run(['remove', root]);
  assert.match(run(['list']).stdout, /No packages installed/i);
  const after = run(['--mode', 'rpc', '--no-session'], '{\"id\":\"commands\",\"type\":\"get_commands\"}\n');
  const afterCommands = after.stdout.split('\n').filter(Boolean).map(line => JSON.parse(line)).find(line => line.id === 'commands').data.commands;
  assert(!afterCommands.some(c => ['pimordial-audit', 'pimordial-verify', 'pimordial-build', 'pimordial-review', 'skill:engineering', 'skill:interface-craft'].includes(c.name)));
});

test('real Pi executes the registered inspection tool without a model', { skip: !bin && 'Set PI_BIN to a Pi executable' }, async t => {
  const { writeFile, mkdir } = await import('node:fs/promises');
  const home = await mkdtemp(join(tmpdir(), 'pimordial tool -'));
  t.after(() => rm(home, { recursive: true, force: true }));
  await mkdir(join(home, 'nested folder'));
  await writeFile(join(home, 'nested folder', 'package.json'), '{"packageManager":"npm@10.0.0","scripts":{"test":"DO_NOT_EXECUTE"}}');
  const env = { ...process.env, PI_CODING_AGENT_DIR: join(home, 'agent'), PI_OFFLINE: '1', HOME: home, USERPROFILE: home };
  const notice = await new Promise((resolveNotice, reject) => {
    const pi = piCommand(bin, ['--offline', '--mode', 'rpc', '--no-session', '--no-extensions', '--no-skills', '-e', join(root, 'eval/tool-probe.js')]);
    const child = spawn(pi.command, pi.args, { cwd: home, env });
    let buffer = '', stderr = '', found;
    const timeout = setTimeout(() => { child.kill(); reject(new Error('Timed out waiting for tool result')); }, 20000);
    child.on('error', reject);
    child.stderr.on('data', chunk => { stderr += chunk; });
    child.stdout.on('data', chunk => {
      buffer += chunk.toString();
      const lines = buffer.split('\n'); buffer = lines.pop();
      for (const line of lines) {
        if (!line) continue;
        const record = JSON.parse(line);
        if (record.type === 'extension_ui_request' && record.method === 'notify') { found = record; child.stdin.end(); }
      }
    });
    child.on('close', code => { clearTimeout(timeout); if (code === 0 && found) resolveNotice(found); else reject(new Error(`Pi exited ${code}: ${stderr}`)); });
    child.stdin.write('{"type":"prompt","message":"/test_inspect nested folder"}\n');
  });
  const payload = JSON.parse(notice.message);
  assert.match(payload.content[0].text, /npm run test/);
  assert.match(payload.content[0].text, /nested folder/);
  assert(!payload.content[0].text.includes('DO_NOT_EXECUTE'));
});


test('real Pi runs the Git review command over RPC', { skip: !bin && 'Set PI_BIN to a Pi executable' }, async t => {
  const { writeFile } = await import('node:fs/promises');
  const home = await mkdtemp(join(tmpdir(), 'pimordial review -'));
  t.after(() => rm(home, { recursive: true, force: true }));
  const env = { ...process.env, PI_CODING_AGENT_DIR: join(home, 'agent'), PI_OFFLINE: '1', HOME: home, USERPROFILE: home };
  const git = (args) => {
    const result = spawnSync('git', args, { cwd: home, env, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
  };
  git(['init', '-q']);
  await writeFile(join(home, 'a.txt'), 'CONFIDENTIAL  \n');
  git(['add', 'a.txt']);
  const notification = await new Promise((resolveNotice, reject) => {
    const pi = piCommand(bin, ['--offline', '--mode', 'rpc', '--no-session', '--no-extensions', '--no-skills', '-e', join(root, 'extensions/index.js')]);
    const child = spawn(pi.command, pi.args, { cwd: home, env });
    let buffer = '', stderr = '', found;
    const timeout = setTimeout(() => { child.kill(); reject(new Error('Timed out waiting for review')); }, 20000);
    child.on('error', reject);
    child.stderr.on('data', chunk => { stderr += chunk; });
    child.stdout.on('data', chunk => {
      buffer += chunk.toString();
      const lines = buffer.split('\n'); buffer = lines.pop();
      for (const line of lines) {
        if (!line) continue;
        const record = JSON.parse(line);
        if (record.type === 'extension_ui_request' && record.method === 'notify') { found = record; child.stdin.end(); }
      }
    });
    child.on('close', code => { clearTimeout(timeout); if (code === 0 && found) resolveNotice(found); else reject(new Error(`Pi exited ${code}: ${stderr}`)); });
    child.stdin.write('{"type":"prompt","message":"/pimordial-review"}\n');
  });
  assert.match(notification.message, /Staged changes: Git reported problems/);
  assert.match(notification.message, /a\.txt/);
  assert(!notification.message.includes('CONFIDENTIAL'));
});

test('real Pi executes the Git check tool over RPC', { skip: !bin && 'Set PI_BIN to a Pi executable' }, async t => {
  const { writeFile } = await import('node:fs/promises');
  const home = await mkdtemp(join(tmpdir(), 'pimordial review -'));
  t.after(() => rm(home, { recursive: true, force: true }));
  const env = { ...process.env, PI_CODING_AGENT_DIR: join(home, 'agent'), PI_OFFLINE: '1', HOME: home, USERPROFILE: home };
  const git = (args) => {
    const result = spawnSync('git', args, { cwd: home, env, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
  };
  git(['init', '-q']);
  await writeFile(join(home, 'a.txt'), 'CONFIDENTIAL  \n');
  git(['add', 'a.txt']);
  const notification = await new Promise((resolveNotice, reject) => {
    const pi = piCommand(bin, ['--offline', '--mode', 'rpc', '--no-session', '--no-extensions', '--no-skills', '-e', join(root, 'eval/tool-probe.js')]);
    const child = spawn(pi.command, pi.args, { cwd: home, env });
    let buffer = '', stderr = '', found;
    const timeout = setTimeout(() => { child.kill(); reject(new Error('Timed out waiting for review')); }, 20000);
    child.on('error', reject);
    child.stderr.on('data', chunk => { stderr += chunk; });
    child.stdout.on('data', chunk => {
      buffer += chunk.toString();
      const lines = buffer.split('\n'); buffer = lines.pop();
      for (const line of lines) {
        if (!line) continue;
        const record = JSON.parse(line);
        if (record.type === 'extension_ui_request' && record.method === 'notify') { found = record; child.stdin.end(); }
      }
    });
    child.on('close', code => { clearTimeout(timeout); if (code === 0 && found) resolveNotice(found); else reject(new Error(`Pi exited ${code}: ${stderr}`)); });
    child.stdin.write('{"type":"prompt","message":"/test_review"}\n');
  });
  const payload = JSON.parse(notification.message);
  assert.equal(payload.details.staged.status, 'issues');
  assert.match(payload.content[0].text, /a\.txt/);
  assert(!payload.content[0].text.includes('CONFIDENTIAL'));
});

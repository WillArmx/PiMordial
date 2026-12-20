import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { tasks } from '../eval/task-suite/tasks.js';
import { argumentsFor, findPython, parseRun, runTrial, verify } from '../eval/task-suite/runner.js';

function tmp(t) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'pi-suite-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('verifiers reject faulty fixtures and accept correct alternatives', t => {
  const dir = tmp(t);
  const python = findPython();
  for (const task of tasks) {
    if (task.python && !python) continue;
    writeFileSync(path.join(dir, task.file), task.initial);
    assert.equal(verify(task, dir, python).status, task.noEdit ? 'passed' : 'failed');
    if (task.id === 'js-boundary') writeFileSync(path.join(dir, task.file), 'module.exports=(v,l,h)=>v<l?l:v>h?h:v;');
    if (task.id === 'python-boundary') writeFileSync(path.join(dir, task.file), 'def slug(text):\n    return "-".join(text.lower().split())\n');
    assert.equal(verify(task, dir, python).status, 'passed');
    if (task.noEdit) {
      writeFileSync(path.join(dir, task.file), task.initial + '// changed\n');
      assert.equal(verify(task, dir, python).status, 'failed');
    }
  }
});

test('only the intended resources differ and JSON failures are not scored as passes', () => {
  const base = argumentsFor('base', 'provider/model', 'prompt');
  const full = argumentsFor('full', 'provider/model', 'prompt');
  assert(!base.includes('-e'));
  assert(full.includes('-e') && full.includes('--skill'));
  assert.throws(() => argumentsFor('unknown', 'model', 'prompt'));
  assert.equal(parseRun('{}\n').ok, false);
  assert.equal(parseRun('broken').ok, false);
  assert.equal(parseRun('{"type":"agent_end"}\n{"type":"message_end","message":{"role":"assistant","stopReason":"length"}}').ok, false);
  assert.equal(parseRun('{"type":"message_end","message":{"role":"assistant","stopReason":"stop"}}\n{"type":"agent_end"}').ok, true);
});

test('runs an end-to-end fake Pi trial without calling a model', t => {
  const dir = tmp(t);
  const fake = path.join(dir, 'fake-pi.js');
  writeFileSync(fake, `const fs=require('node:fs');fs.writeFileSync('range.cjs','module.exports=(v,l,h)=>Math.min(h,Math.max(l,v));');console.log(JSON.stringify({type:'message_end',message:{role:'assistant',stopReason:'stop',usage:{input:10,output:5}}}));console.log(JSON.stringify({type:'agent_end'}));`);
  const result = runTrial({ bin: fake, model: 'fake/model', variant: 'full', task: tasks[0], timeoutMs: 10000, python: null });
  assert.equal(result.status, 'passed');
  assert.equal(result.usage.input, 10);
});

test('CLI requires an explicit execution acknowledgement', () => {
  const result = spawnSync(process.execPath, ['eval/task-suite/run.js'], { encoding: 'utf8' });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /allow-agent-execution/);
});

test('full CLI emits twelve labelled results using a fake agent', t => {
  if (!findPython()) return t.skip('Python 3 not installed');
  const dir = tmp(t);
  const fake = path.join(dir, 'fake-pi.js');
  writeFileSync(fake, `const fs=require('node:fs');if(process.argv.includes('--version')){console.log('fake-1');process.exit(0)}if(fs.existsSync('range.cjs'))fs.writeFileSync('range.cjs','module.exports=(v,l,h)=>Math.min(h,Math.max(l,v));');if(fs.existsSync('slug.py'))fs.writeFileSync('slug.py','def slug(text):\\n    return "-".join(text.lower().split())\\n');console.log(JSON.stringify({type:'message_end',message:{role:'assistant',stopReason:'stop'}}));console.log(JSON.stringify({type:'agent_end'}));`);
  const result = spawnSync(process.execPath, ['eval/task-suite/run.js', '--allow-agent-execution', '--model', 'fake/model', '--timeout-seconds', '10'], { encoding: 'utf8', env: { ...process.env, PI_BIN: fake }, timeout: 30000 });
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.equal(report.results.length, 12);
  assert(report.results.every(r => r.status === 'passed'));
  assert.equal(new Set(report.results.map(r => r.variant)).size, 4);
});

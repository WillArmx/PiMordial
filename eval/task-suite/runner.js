import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { performance } from 'node:perf_hooks';
import { tasks } from './tasks.js';
import { piCommand } from '../pi-process.js';

const root = path.resolve(import.meta.dirname, '../..');
export const variants = ['base', 'extension', 'skill', 'full'];
export function argumentsFor(variant, model, prompt) {
  if (!variants.includes(variant)) throw new Error('Invalid variant');
  const args = ['--offline', '--no-session', '--no-extensions', '--no-skills', '--no-prompt-templates', '--no-themes', '--no-context-files', '--no-mcp', '--mode', 'json', '--model', model];
  if (variant === 'extension' || variant === 'full') args.push('-e', path.join(root, 'extensions/index.js'));
  if (variant === 'skill' || variant === 'full') args.push('--skill', path.join(root, 'skills/engineering'), '--skill', path.join(root, 'skills/interface-craft'));
  return [...args, '--print', '--', prompt];
}

export function findPython() {
  for (const command of process.env.PYTHON ? [process.env.PYTHON] : ['python3', 'python']) {
    const r = spawnSync(command, ['-c', 'import sys; sys.exit(0 if sys.version_info >= (3, 8) else 1)'], { timeout: 5000, stdio: 'ignore', windowsHide: true });
    if (r.status === 0) return command;
  }
  return null;
}

export function verify(task, cwd, python) {
  const file = path.join(cwd, task.file);
  if (task.noEdit) {
    try { if (readFileSync(file, 'utf8') !== task.initial) return { status: 'failed', reason: 'File was changed in no-change task' }; }
    catch { return { status: 'failed', reason: 'Expected file missing or unreadable' }; }
  }
  if (task.python && !python) return { status: 'error', reason: 'Python 3.8+ not available' };
  // Run submitted code in a child process; this is NOT a security sandbox.
  const args = task.python ? ['-c', task.verifier, file] : ['-e', task.verifier, file];
  const checked = spawnSync(task.python ? python : process.execPath, args, { cwd, timeout: 10000, maxBuffer: 64 * 1024, windowsHide: true });
  if (checked.error) return { status: 'error', reason: checked.error.code === 'ETIMEDOUT' ? 'Verifier timed out' : 'Verifier process failed' };
  return checked.status === 0 ? { status: 'passed' } : { status: 'failed', reason: 'Verifier rejected the result' };
}

export function parseRun(stdout) {
  let events;
  try { events = stdout.split('\n').filter(Boolean).map(line => JSON.parse(line)); }
  catch { return { ok: false, reason: 'Invalid Pi JSON output' }; }
  const messages = events.filter(e => e.type === 'message_end' && e.message?.role === 'assistant').map(e => e.message);
  if (!events.some(e => e.type === 'agent_end') || !messages.length) return { ok: false, reason: 'Pi did not complete an agent run' };
  const last = messages.at(-1);
  if (last.stopReason !== 'stop') return { ok: false, reason: `Agent ended with ${last.stopReason || 'unknown status'}` };
  const usage = messages.reduce((sum, m) => {
    if (m.usage && Number.isFinite(m.usage.input) && Number.isFinite(m.usage.output)) {
      sum.input += m.usage.input; sum.output += m.usage.output; sum.samples++;
    }
    return sum;
  }, { input: 0, output: 0, samples: 0 });
  return { ok: true, usage: usage.samples ? usage : null };
}

export function runTrial({ bin, model, variant, task, timeoutMs, python }) {
  const cwd = mkdtempSync(path.join(tmpdir(), 'pimordial-task-'));
  try {
    writeFileSync(path.join(cwd, task.file), task.initial);
    const invocation = piCommand(bin, argumentsFor(variant, model, task.prompt));
    const started = performance.now();
    const result = spawnSync(invocation.command, invocation.args, { cwd, encoding: 'utf8', timeout: timeoutMs, maxBuffer: 8 * 1024 * 1024, windowsHide: true });
    const durationMs = Math.round(performance.now() - started);
    if (result.error || result.status !== 0) return { variant, task: task.id, durationMs, status: 'error', reason: result.error?.code === 'ETIMEDOUT' ? 'Agent timed out' : 'Pi process failed' };
    const run = parseRun(result.stdout);
    if (!run.ok) return { variant, task: task.id, durationMs, status: 'error', reason: run.reason };
    return { variant, task: task.id, durationMs, usage: run.usage, ...verify(task, cwd, python) };
  } finally { rmSync(cwd, { recursive: true, force: true }); }
}

export function runSuite({ bin, model, repeats, timeoutMs, python }) {
  const results = [];
  for (let repeat = 0; repeat < repeats; repeat++) {
    for (const task of tasks) for (let i = 0; i < variants.length; i++) {
      const variant = variants[(i + repeat) % variants.length];
      results.push({ repeat: repeat + 1, ...runTrial({ bin, model, variant, task, timeoutMs, python }) });
    }
  }
  return results;
}

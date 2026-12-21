import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const exec = promisify(execFile);
const MAX_BUFFER = 128 * 1024;
const cleanLine = line => String(line).replace(/[\x00-\x1f\x7f-\x9f\u2028\u2029]/g, '?').slice(0, 240);

async function git(cwd, args, signal) {
  try {
    const { stdout, stderr } = await exec('git', ['--no-pager', '-c', 'core.fsmonitor=false', '-c', 'core.safecrlf=false', ...args], {
      cwd, timeout: 5000, maxBuffer: MAX_BUFFER, windowsHide: true, signal,
      env: { ...process.env, GIT_OPTIONAL_LOCKS: '0', GIT_PAGER: 'cat', LC_ALL: 'C' }
    });
    return { code: 0, stdout, stderr };
  } catch (error) {
    if (signal?.aborted) throw error;
    // Only a normal numeric Git exit is interpretable; timeouts and output overflow are errors.
    return { code: typeof error.code === 'number' && !error.killed ? error.code : null, stdout: error.stdout || '', stderr: error.stderr || '', error: error.code || error.message };
  }
}

function boundedLines(text, limit = 50) {
  const lines = text.trimEnd().split('\n').filter(Boolean);
  return { lines: lines.slice(0, limit).map(cleanLine), truncated: lines.length > limit };
}

async function check(cwd, staged, signal) {
  const result = await git(cwd, ['diff', '--no-ext-diff', '--no-textconv', '--no-color', '--check', ...(staged ? ['--cached'] : []), '--', ':/'], signal);
  if (result.code === 0) return { status: 'clean', lines: [], truncated: false };
  // --check reports offending source lines after headers; do not copy source content into the notification.
  const headers = result.stdout.split('\n').filter(line => !line.startsWith('+') && /:\d+: /.test(line));
  if (result.code !== null && result.code > 0 && !result.stderr.trim() && headers.length) {
    return { status: 'issues', ...boundedLines(headers.join('\n')) };
  }
  return { status: 'error', lines: [], truncated: false, error: cleanLine(result.stderr || result.error || 'Git check failed') };
}

/** Snapshot for human review. No tests, staging, commits or edits are performed. */
export async function reviewChanges(cwd, { signal } = {}) {
  signal?.throwIfAborted();
  const status = await git(cwd, ['status', '--short', '--branch', '--untracked-files=normal'], signal);
  if (status.code !== 0) return { status: 'error', error: cleanLine(status.stderr || status.error || 'Git status failed') };
  const [unstaged, staged] = await Promise.all([check(cwd, false, signal), check(cwd, true, signal)]);
  return { status: 'ok', changes: boundedLines(status.stdout), unstaged, staged };
}

export function formatReview(result) {
  if (result.status !== 'ok') return `Git review unavailable: ${result.error}`;
  const formatCheck = (label, value) => {
    if (value.status === 'error') return `${label}: unavailable (${value.error})`;
    if (value.status === 'clean') return `${label}: no whitespace errors or conflict markers reported by Git.`;
    return `${label}: Git reported problems:\n${value.lines.join('\n')}${value.truncated ? '\n... output truncated' : ''}`;
  };
  return [
    `Git status (up to 50 lines):\n${result.changes.lines.join('\n') || '(empty)'}${result.changes.truncated ? '\n... output truncated' : ''}`,
    formatCheck('Unstaged tracked changes', result.unstaged),
    formatCheck('Staged changes', result.staged),
    'Untracked and ignored files are not checked by git diff --check; inspect them separately. No tests or code review were performed. Results are a snapshot.'
  ].join('\n\n');
}

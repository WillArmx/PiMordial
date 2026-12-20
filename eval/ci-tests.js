// Run the existing test suite and surface TAP failure details as CI annotations.
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export function failureSummaries(tap) {
  const lines = tap.split(/\r?\n/);
  const summaries = [];
  for (let i = 0; i < lines.length; i++) {
    if (!/^not ok \d+ - /.test(lines[i])) continue;
    const block = [lines[i]];
    for (i++; i < lines.length && !/^\s*\.\.\.\s*$/.test(lines[i]) && !/^(?:ok|not ok) \d+ - /.test(lines[i]); i++) block.push(lines[i]);
    summaries.push(block.join('\n').slice(0, 3000));
  }
  return summaries;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = spawnSync(process.execPath, ['--test', '--test-reporter=tap'], { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
  process.stdout.write(result.stdout || '');
  process.stderr.write(result.stderr || '');
  if (result.status !== 0) {
    if (process.env.GITHUB_ACTIONS === 'true') {
      const failures = failureSummaries(result.stdout || '');
      if (!failures.length) failures.push(`Test runner failed: ${result.error?.message || `exit ${result.status}`}`);
      for (const failure of failures) console.log(`::error title=Test failure::${failure.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A')}`);
    }
    process.exitCode = result.status || 1;
  }
}

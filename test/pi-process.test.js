import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { piCommand } from '../eval/pi-process.js';

test('runs JavaScript CLI through Node with argument boundaries intact', () => {
  const file = path.join('folder with spaces', 'cli.js');
  const result = piCommand(file, ['install', 'path with spaces & chars']);
  assert.equal(result.command, process.execPath);
  assert.deepEqual(result.args, [path.resolve(file), 'install', 'path with spaces & chars']);
});

test('uses an executable directly and rejects shell scripts requiring a shell', () => {
  assert.deepEqual(piCommand('/usr/bin/pi', ['--version']), { command: '/usr/bin/pi', args: ['--version'] });
  assert.throws(() => piCommand('C:\\Program Files\\pi.cmd'), /must not point/);
  assert.throws(() => piCommand('x.BAT'), /must not point/);
  assert.throws(() => piCommand(''), /Set PI_BIN/);
});

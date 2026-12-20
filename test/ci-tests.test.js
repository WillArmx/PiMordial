import { test } from 'node:test';
import assert from 'node:assert/strict';
import { failureSummaries } from '../eval/ci-tests.js';

test('extracts failed TAP blocks without treating a successful suite as failed', () => {
  const tap = 'TAP version 13\nnot ok 1 - first\n  ---\n  error: broken\n  ...\nok 2 - second\nnot ok 3 - third\n  ---\n  error: other\n  ...\n';
  const failures = failureSummaries(tap);
  assert.equal(failures.length, 2);
  assert.match(failures[0], /broken/);
  assert.match(failures[1], /other/);
  assert.deepEqual(failureSummaries('TAP version 13\nok 1 - fine\n'), []);
});

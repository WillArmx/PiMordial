import { spawnSync } from 'node:child_process';
import { piCommand } from '../pi-process.js';
import { findPython, runSuite } from './runner.js';

function die(message) { console.error(message); process.exit(1); }
const argv = process.argv.slice(2);
if (!argv.includes('--allow-agent-execution')) die('This evaluation runs model-generated commands and code with your OS permissions. Use a disposable, network-restricted sandbox and pass --allow-agent-execution to acknowledge.');
const value = name => {
  const index = argv.indexOf(name);
  if (index < 0) return undefined;
  if (!argv[index + 1] || argv[index + 1].startsWith('--')) die(`Missing value for ${name}`);
  return argv[index + 1];
};
const model = value('--model');
const bin = process.env.PI_BIN;
if (!bin || !model) die('Set PI_BIN and pass --model provider/model. Configure authentication in Pi beforehand; no credentials are requested here.');
const repeats = Number(value('--repeats') || 1);
const timeoutSeconds = Number(value('--timeout-seconds') || 120);
if (!Number.isInteger(repeats) || repeats < 1 || repeats > 10 || !Number.isInteger(timeoutSeconds) || timeoutSeconds < 10 || timeoutSeconds > 1800) die('Use 1–10 repeats and 10–1800 timeout seconds.');
const python = findPython();
if (!python) die('Python 3.8+ is required for the Python task; set PYTHON to its executable if needed.');
const pi = piCommand(bin, ['--version']);
const version = spawnSync(pi.command, pi.args, { encoding: 'utf8', timeout: 20000, windowsHide: true });
if (version.status !== 0) die('Could not run Pi --version.');
console.error(`Running ${12 * repeats} agent trials; this can incur model costs. No hard token or spending limit is enforced.`);
const results = runSuite({ bin, model, repeats, timeoutMs: timeoutSeconds * 1000, python });
console.log(JSON.stringify({ suite: 'pimordial-smoke-v1', limitations: 'Public toy tasks; not isolated; not a general benchmark', model, piVersion: version.stdout.trim(), nodeVersion: process.version, platform: `${process.platform}/${process.arch}`, repeats, timeoutSeconds, results }, null, 2));
if (results.some(r => r.status === 'error')) process.exitCode = 1;

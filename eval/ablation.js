// Measures loading and startup, not task performance or model quality.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import { piCommand } from './pi-process.js';

const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const bin = process.env.PI_BIN;
if (!bin) { console.error('Set PI_BIN to a Pi executable.'); process.exit(1); }
const repetitions = Number(process.env.REPETITIONS || 5);
if (!Number.isInteger(repetitions) || repetitions < 1 || repetitions > 50) throw new Error('REPETITIONS must be 1..50');
const configurations = [
  { name: 'base', extension: false, skill: false },
  { name: 'extension', extension: true, skill: false },
  { name: 'skill', extension: false, skill: true },
  { name: 'full', extension: true, skill: true }
];
const temp = mkdtempSync(path.join(tmpdir(), 'pimordial-ablation-'));
try {
  const env = { ...process.env, PI_CODING_AGENT_DIR: path.join(temp, 'agent'), HOME: temp, USERPROFILE: temp, PI_OFFLINE: '1' };
  const pi = piCommand(bin);
  const versionRun = spawnSync(pi.command, [...pi.args, '--version'], { env, encoding: 'utf8', timeout: 20000 });
  if (versionRun.status !== 0) throw new Error(`Pi version failed: ${versionRun.stderr}`);
  const measurements = [];
  for (let repeat = 0; repeat < repetitions; repeat++) {
    // Rotate order to reduce systematic order bias, without claiming statistical inference.
    for (let i = 0; i < configurations.length; i++) {
      const config = configurations[(i + repeat) % configurations.length];
      const args = ['--offline', '--mode', 'rpc', '--no-session', '--no-extensions', '--no-skills', '-e', path.join(root, 'eval/probe.js')];
      if (config.extension) args.push('-e', path.join(root, 'extensions/index.js'));
      if (config.skill) args.push('--skill', path.join(root, 'skills/engineering'));
      const input = '{"id":"commands","type":"get_commands"}\n{"id":"probe","type":"prompt","message":"/eval_probe"}\n';
      const start = performance.now();
      const result = spawnSync(pi.command, [...pi.args, ...args], { cwd: temp, env, input, encoding: 'utf8', timeout: 30000, maxBuffer: 1024 * 1024 });
      const elapsedMs = performance.now() - start;
      if (result.status !== 0 || result.error) throw new Error(`${config.name}: ${result.stderr} ${result.error || ''}`);
      const records = result.stdout.trim().split('\n').filter(Boolean).map(line => JSON.parse(line));
      const response = records.find(x => x.id === 'commands');
      const probe = records.find(x => x.type === 'extension_ui_request' && x.method === 'notify' && x.message?.includes('"tools"'));
      if (!response?.success || !probe) throw new Error(`${config.name}: invalid RPC response ${result.stdout} ${result.stderr}`);
      const commands = response.data.commands.map(x => x.name);
      const tools = JSON.parse(probe.message).tools;
      const actual = { extension: commands.includes('pimordial') && tools.includes('pimordial_inspect'), skill: commands.includes('skill:engineering') };
      if (actual.extension !== config.extension || actual.skill !== config.skill) throw new Error(`${config.name}: unexpected resources ${JSON.stringify(actual)}`);
      measurements.push({ config: config.name, repeat: repeat + 1, elapsedMs: Math.round(elapsedMs * 10) / 10, tools, hasSkill: actual.skill });
    }
  }
  const summary = configurations.map(({ name }) => {
    const samples = measurements.filter(m => m.config === name).map(m => m.elapsedMs).sort((a, b) => a - b);
    const mid = Math.floor(samples.length / 2);
    return { config: name, runs: samples.length, medianMs: samples.length % 2 ? samples[mid] : Math.round((samples[mid - 1] + samples[mid]) * 5) / 10, minMs: samples[0], maxMs: samples.at(-1) };
  });
  console.log(JSON.stringify({ purpose: 'Offline load and startup ablation; not a model/task evaluation', piVersion: versionRun.stdout.trim(), nodeVersion: process.version, platform: `${process.platform}/${process.arch}`, measurements, summary }, null, 2));
} finally { rmSync(temp, { recursive: true, force: true }); }

// Resolve Pi without invoking a shell. Windows users can supply Pi's JavaScript CLI entry.
import path from 'node:path';

export function piCommand(bin, args = []) {
  if (!bin || typeof bin !== 'string') throw new Error('Set PI_BIN to a Pi executable or JavaScript CLI entry.');
  if (/\.(?:cmd|bat)$/i.test(bin)) {
    throw new Error('PI_BIN must not point to a .cmd or .bat shim; use the Pi JavaScript CLI entry instead.');
  }
  if (/\.(?:js|mjs|cjs)$/i.test(bin)) return { command: process.execPath, args: [path.resolve(bin), ...args] };
  return { command: bin, args };
}

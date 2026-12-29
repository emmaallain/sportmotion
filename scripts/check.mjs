// Runs every verification at the same time and reports each result. `npm run check`
import { spawn } from 'node:child_process';

const checks = {
  typecheck: ['tsc', ['--noEmit']],
  lint: ['eslint', ['.']],
  tests: ['jest', ['--silent']],
  database: ['tsx', ['--test', 'supabase/tests/database.spec.ts']],
};
const run = ([name, [command, args]]) =>
  new Promise((resolve) => {
    let output = '';
    const child = spawn('npx', [command, ...args]);
    child.stdout.on('data', (d) => (output += d));
    child.stderr.on('data', (d) => (output += d));
    child.on('close', (code) => {
      console.log(`${code === 0 ? '✔' : '✖'} ${name}`);
      if (code !== 0) console.log(output);
      else console.log((output.match(/^(Tests:|# pass|# fail).*$/gm) ?? []).join('\n'));
      resolve(code);
    });
  });
const codes = await Promise.all(Object.entries(checks).map(run));
process.exit(codes.every((c) => c === 0) ? 0 : 1);

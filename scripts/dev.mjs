/* اجرای همزمان سرور API و dev server ویت با یک دستور: npm run dev */
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const children = [];

function run(args, name) {
  const child = spawn(process.execPath, args, { stdio: 'inherit', env: process.env });
  child.on('exit', (code) => {
    console.log(`[dev] ${name} بسته شد (${code ?? 0})`);
    children.forEach((other) => other !== child && other.kill('SIGTERM'));
    process.exit(code ?? 0);
  });
  children.push(child);
  return child;
}

run(['server/index.js'], 'api');
run([fileURLToPath(new URL('../node_modules/vite/bin/vite.js', import.meta.url))], 'vite');

const stop = () => children.forEach((child) => child.kill('SIGTERM'));
process.on('SIGINT', stop);
process.on('SIGTERM', stop);

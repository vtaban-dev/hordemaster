import { execSync } from 'node:child_process';
import { defineConfig } from 'vite';
/** Day and commit of what is being built, so the reports say which version somebody played. */
const build = () => { try { return execSync('git log -1 --format="%cs %h"', { encoding: 'utf8' }).trim(); } catch { return 'unknown'; } };
export default defineConfig({ base: './', define: { __BUILD__: JSON.stringify(build()) }, build: { target: 'es2022', chunkSizeWarningLimit: 1200 } });

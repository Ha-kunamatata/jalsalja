// 만들어야 할 음성 목록을 JSON으로 뽑는다: node scripts/en-audio/list.mjs > list.json
import { build } from 'esbuild';
const r = await build({ entryPoints: ['src/growth/english/audio.ts'], bundle: true, format: 'esm', write: false });
const m = await import('data:text/javascript;base64,' + Buffer.from(r.outputFiles[0].text).toString('base64'));
process.stdout.write(JSON.stringify(m.audioList()));

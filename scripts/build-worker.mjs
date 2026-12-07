import {mkdir, readdir, readFile, writeFile} from 'node:fs/promises';
import {join} from 'node:path';

const types = {
  css:'text/css; charset=utf-8',
  html:'text/html; charset=utf-8',
  js:'text/javascript; charset=utf-8',
  svg:'image/svg+xml',
  txt:'text/plain; charset=utf-8'
};

async function collectAssets(directory, relative = '') {
  const entries = [];
  for (const entry of await readdir(directory, {withFileTypes:true})) {
    if (!relative && ['server','.openai'].includes(entry.name)) continue;
    const key = relative + '/' + entry.name;
    const path = join(directory,entry.name);
    if (entry.isDirectory()) entries.push(...await collectAssets(path,key));
    if (entry.isFile()) {
      const type=types[entry.name.split('.').at(-1)];
      if (!type) throw new Error('Unsupported frontend asset: '+key);
      entries.push([key,[type,await readFile(path,'utf8')]]);
    }
  }
  return entries;
}

const assets=Object.fromEntries((await collectAssets('dist')).sort(([a],[b])=>a.localeCompare(b)));
const worker=await readFile('worker/index.js','utf8');
await mkdir('dist/server',{recursive:true});
await writeFile('dist/server/index.js','const assets = '+JSON.stringify(assets)+';\n'+worker);

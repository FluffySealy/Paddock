import fs from 'node:fs';
import path from 'node:path';
const assets={};function walk(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,e.name);if(e.isDirectory())walk(p);else{const url='/'+path.relative('web',p);assets[url]=[p.endsWith('.png')?'image/png':p.endsWith('.js')?'text/javascript; charset=utf-8':'text/html; charset=utf-8',fs.readFileSync(p).toString('base64')]}}}walk('web');
fs.rmSync('dist',{recursive:true,force:true});fs.mkdirSync('dist/server',{recursive:true});fs.mkdirSync('dist/.openai',{recursive:true});fs.cpSync('drizzle','dist/drizzle',{recursive:true});fs.copyFileSync('.openai/hosting.json','dist/.openai/hosting.json');
fs.writeFileSync('dist/server/index.js','const ASSETS = '+JSON.stringify(assets)+';\n'+fs.readFileSync('worker/index.js','utf8'))

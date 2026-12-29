import fs from 'node:fs';
const raw=process.env.PADDOCK_API_URL||'';
if(raw){const url=new URL(raw);if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||url.pathname!=='/')throw Error('PADDOCK_API_URL must be an HTTPS origin, without credentials or path');}
fs.rmSync('pages-dist',{recursive:true,force:true});fs.cpSync('web','pages-dist',{recursive:true});
fs.writeFileSync('pages-dist/pages-config.js','globalThis.PADDOCK_PAGES_MODE=true;globalThis.PADDOCK_API_BASE='+JSON.stringify(raw?new URL(raw).origin:'')+';\n');
fs.writeFileSync('pages-dist/.nojekyll','');

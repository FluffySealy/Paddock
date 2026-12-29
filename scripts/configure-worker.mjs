import fs from 'node:fs';
const owner=String(process.env.GITHUB_REPOSITORY_OWNER||'').toLowerCase(),database=String(process.env.PADDOCK_D1_ID||'');
if(!/^[a-z0-9-]+$/.test(owner))throw Error('Invalid GitHub account name.');
if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(database))throw Error('Set PADDOCK_D1_ID to the D1 database UUID.');
fs.writeFileSync('wrangler.toml',`name = "paddock-api"\nmain = "worker/standalone.js"\ncompatibility_date = "2026-12-29"\nworkers_dev = true\n\n[vars]\nPAGES_ORIGIN = "https://${owner}.github.io"\n\n[[d1_databases]]\nbinding = "DB"\ndatabase_name = "paddock"\ndatabase_id = "${database}"\nmigrations_dir = "drizzle"\n`);

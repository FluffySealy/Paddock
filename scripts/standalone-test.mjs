import assert from 'node:assert/strict';import worker from '../worker/standalone.js';
const origin='https://example.github.io',secret='x'.repeat(40),env={PAGES_ORIGIN:origin,PADDOCK_ACCESS_TOKEN:secret};
let res=await worker.fetch(new Request('https://api.example.com/api/status',{headers:{Origin:'https://other.github.io',Authorization:'Bearer '+secret}}),env);assert.equal(res.status,403);
res=await worker.fetch(new Request('https://api.example.com/api/status',{headers:{Origin:origin,'oai-authenticated-user-id':'spoof'}}),env);assert.equal(res.status,401);
res=await worker.fetch(new Request('https://api.example.com/api/status',{method:'OPTIONS',headers:{Origin:origin}}),env);assert.equal(res.status,204);assert.equal(res.headers.get('Access-Control-Allow-Origin'),origin);
res=await worker.fetch(new Request('https://api.example.com/api/status',{headers:{Origin:origin,Authorization:'Bearer '+secret}}),env);assert.equal(res.status,503);
const db={prepare(){return {bind(){return {first:async()=>null}}}}};res=await worker.fetch(new Request('https://api.example.com/api/status',{headers:{Origin:origin,Authorization:'Bearer '+secret,'oai-authenticated-user-id':'spoof'}}),{...env,DB:db,PADDOCK_ENCRYPTION_KEY:'dummy'});assert.equal(res.status,200);assert.equal((await res.json()).connected,false);
console.log('Standalone API denies wrong origins or missing token; authorized CORS and upstream identity isolation verified');

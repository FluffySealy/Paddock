import hosted from './index.js';
const encoder=new TextEncoder();
const cors=(origin)=>({'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Authorization, Content-Type','Access-Control-Max-Age':'600','Vary':'Origin','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
const fail=(message,status,origin)=>new Response(JSON.stringify({error:message}),{status,headers:{...cors(origin),'Content-Type':'application/json; charset=utf-8'}});
async function equal(a,b){
 if(typeof a!=='string'||typeof b!=='string'||a.length>512||b.length<32)return false;
 const [x,y]=await Promise.all([crypto.subtle.digest('SHA-256',encoder.encode(a)),crypto.subtle.digest('SHA-256',encoder.encode(b))]);
 const A=new Uint8Array(x),B=new Uint8Array(y);let diff=0;for(let i=0;i<A.length;i++)diff|=A[i]^B[i];return diff===0;
}
export default {async fetch(request,env){
 const u=new URL(request.url),origin=request.headers.get('Origin')||'';
 if(!env.PAGES_ORIGIN||!/^https:\/\/[a-z0-9-]+\.github\.io$/i.test(env.PAGES_ORIGIN)||origin!==env.PAGES_ORIGIN)return new Response('Forbidden',{status:403,headers:{'Cache-Control':'no-store'}});
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers:cors(origin)});
 if(!u.pathname.startsWith('/api/')||!['GET','POST'].includes(request.method))return fail('Not found.',404,origin);
 const token=request.headers.get('Authorization')?.match(/^Bearer ([^\s]+)$/)?.[1];
 if(!await equal(token,env.PADDOCK_ACCESS_TOKEN))return fail('Sign in with your Paddock access passphrase.',401,origin);
 if(!env.DB||!env.PADDOCK_ENCRYPTION_KEY)return fail('Backend not configured.',503,origin);
 const headers=new Headers(request.headers);
 headers.delete('Authorization');headers.delete('oai-authenticated-user-id');headers.set('oai-authenticated-user-id','standalone-owner');
 // Existing worker requires same-origin POST. The verified cross-origin origin and bearer are checked above.
 headers.set('Origin',u.origin);
 if(u.pathname==='/api/bootstrap'&&request.method==='POST'){
  // Only the passphrase-authenticated owner can ask the Worker to activate deployment secrets.
  const output={oddsConfigured:!!env.PROPLINE_API_KEY,formConfigured:!!env.FORMFAV_API_KEY,oddsConnected:false,formConnected:false};
  const connect=async(path,body)=>hosted.fetch(new Request(new URL(path,u.origin),{method:'POST',headers:{'Content-Type':'application/json','Origin':u.origin,'oai-authenticated-user-id':'standalone-owner'},body:JSON.stringify(body)}),env);
  if(env.PROPLINE_API_KEY){try{const r=await connect('/api/connect',{provider:'odds',key:env.PROPLINE_API_KEY});output.oddsConnected=r.ok}catch{}}
  if(env.FORMFAV_API_KEY){try{const r=await connect('/api/form/connect',{key:env.FORMFAV_API_KEY});output.formConnected=r.ok}catch{}}
  return new Response(JSON.stringify(output),{headers:{...cors(origin),'Content-Type':'application/json; charset=utf-8'}});
 }
 const result=await hosted.fetch(new Request(request,{headers}),env);
 const output=new Headers(result.headers);for(const [k,v] of Object.entries(cors(origin)))output.set(k,v);
 return new Response(result.body,{status:result.status,headers:output});
}};

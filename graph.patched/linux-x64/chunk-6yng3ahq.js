// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
class Zee extends Error{timeoutMs;constructor(e,r){super(`${e} timed out after ${r}ms`);this.timeoutMs=r;this.name="BoundedTimeoutError"}}async function ta(e,r,n){let t,o=new Promise((c,i)=>{t=setTimeout((s,u,m)=>s(new Zee(u,m)),Math.min(r,2147483647),i,n,r)});try{return await Promise.race([e,o])}finally{if(t)clearTimeout(t);e.catch(()=>{})}}var sDe=5000;function Sb(e,r){return ta(e,sDe,`[runner:stuck] fs op '${r}' (check TMPDIR mount health)`)}
export{Zee,ta,sDe,Sb};

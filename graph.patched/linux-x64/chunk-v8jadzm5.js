// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{V}from"./chunk-8wjf2a0h.js";import{ww,_1,xW}from"./chunk-ahbn20h1.js";import{Fs}from"./chunk-h1tys0q3.js";import{_}from"./chunk-625sh1p3.js";import{createWriteStream as E}from"fs";import{rename as f,stat as L,unlink as l}from"fs/promises";var d=10485760,I=new RegExp(`[${ww}]`,"gu");function cXs(t){let e=Fs(t).trimEnd();return e.includes(`
`)?_1(_(e)):e.replace(I,xW)}async function I3o(t){let e=process.stdout.isTTY,n=await L(t).then((c)=>c.size).catch(()=>0);if(n>d)await w(t),n=0;let r=p(t),i=null,o=null,a=!1;return{write(c,y){let s=`[${new Date().toISOString()}] [${c}] ${cXs(y)}
`;if(e)process.stdout.write(s);if(a)return;if(n+=Buffer.byteLength(s),o)o.push(s);else r.write(s);if(n>d&&!i){let S=r,u=[];o=u,i=(async()=>{try{await g(S),await w(t),r=p(t),n=0;for(let m of u)n+=Buffer.byteLength(m),r.write(m)}catch{}finally{o=null,i=null}})()}},async close(){a=!0,await i,await g(r)}}}function p(t){let e=E(t,{flags:"a"});return e.on("error",()=>{}),e}function g(t){return new Promise((e)=>{if(t.closed){e();return}t.once("close",()=>e()),t.end()})}async function w(t){let e=`${t}.1`;try{await f(t,e)}catch(n){if(V(n))return;await l(e).catch(()=>{}),await f(t,e).catch(()=>l(t).catch(()=>{}))}}
export{cXs,I3o};

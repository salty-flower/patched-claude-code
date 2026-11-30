// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{K}from"./chunk-kn4g4q73.js";import{kw,kB,Nj}from"./chunk-b1veg6gh.js";import{$s}from"./chunk-c3zv5pw1.js";import{_}from"./chunk-7f9wwz2z.js";import{createWriteStream as E}from"fs";import{rename as f,stat as L,unlink as l}from"fs/promises";var d=10485760,I=new RegExp(`[${kw}]`,"gu");function DJs(t){let e=$s(t).trimEnd();return e.includes(`
`)?kB(_(e)):e.replace(I,Nj)}async function U9r(t){let e=process.stdout.isTTY,n=await L(t).then((c)=>c.size).catch(()=>0);if(n>d)await w(t),n=0;let r=p(t),i=null,o=null,a=!1;return{write(c,y){let s=`[${new Date().toISOString()}] [${c}] ${DJs(y)}
`;if(e)process.stdout.write(s);if(a)return;if(n+=Buffer.byteLength(s),o)o.push(s);else r.write(s);if(n>d&&!i){let S=r,u=[];o=u,i=(async()=>{try{await g(S),await w(t),r=p(t),n=0;for(let m of u)n+=Buffer.byteLength(m),r.write(m)}catch{}finally{o=null,i=null}})()}},async close(){a=!0,await i,await g(r)}}}function p(t){let e=E(t,{flags:"a"});return e.on("error",()=>{}),e}function g(t){return new Promise((e)=>{if(t.closed){e();return}t.once("close",()=>e()),t.end()})}async function w(t){let e=`${t}.1`;try{await f(t,e)}catch(n){if(K(n))return;await l(e).catch(()=>{}),await f(t,e).catch(()=>l(t).catch(()=>{}))}}
export{DJs,U9r};

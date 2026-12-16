// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{X}from"./chunk-gxs6n6hw.js";import{_b,P0,AF}from"./chunk-rdtzmcha.js";import{Si}from"./chunk-59vr3p8v.js";import{_}from"./chunk-nr4akrds.js";import{createWriteStream as E}from"fs";import{rename as f,stat as L,unlink as l}from"fs/promises";var d=10485760,I=new RegExp(`[${_b}]`,"gu");function lVi(t){let e=Si(t).trimEnd();return e.includes(`
`)?P0(_(e)):e.replace(I,AF)}async function q0s(t){let e=process.stdout.isTTY,n=await L(t).then((c)=>c.size).catch(()=>0);if(n>d)await w(t),n=0;let r=p(t),i=null,o=null,a=!1;return{write(c,y){let s=`[${new Date().toISOString()}] [${c}] ${lVi(y)}
`;if(e)process.stdout.write(s);if(a)return;if(n+=Buffer.byteLength(s),o)o.push(s);else r.write(s);if(n>d&&!i){let S=r,u=[];o=u,i=(async()=>{try{await g(S),await w(t),r=p(t),n=0;for(let m of u)n+=Buffer.byteLength(m),r.write(m)}catch{}finally{o=null,i=null}})()}},async close(){a=!0,await i,await g(r)}}}function p(t){let e=E(t,{flags:"a"});return e.on("error",()=>{}),e}function g(t){return new Promise((e)=>{if(t.closed){e();return}t.once("close",()=>e()),t.end()})}async function w(t){let e=`${t}.1`;try{await f(t,e)}catch(n){if(X(n))return;await l(e).catch(()=>{}),await f(t,e).catch(()=>l(t).catch(()=>{}))}}
export{lVi,q0s};

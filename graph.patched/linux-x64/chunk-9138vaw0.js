// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Gr,se}from"./chunk-625sh1p3.js";import{Ir,Rx}from"./chunk-3w6s0j5x.js";import{ED}from"./chunk-dkwtmyqx.js";import{gw,Wz}from"./chunk-xygbzv11.js";import{eF,og}from"./chunk-tx7xtvk5.js";import{he}from"./chunk-gfea5xef.js";import{randomBytes as f}from"crypto";import{constants as a}from"fs";import{mkdir as p,writeFile as w}from"fs/promises";import{basename as l,dirname as E,join as n}from"path";var _="tengu_mossy_knuth";async function tdr(t,i,r,o){let e=og();if(!he(_,{safe:!0})){let m=o?n(e,o):e;await p(m,{recursive:!0,mode:448});let c=n(m,`${t}${Date.now()}${i}`);return await w(c,r),c}await p(e,{recursive:!0,mode:448}),eF(e);let s=n(Gr(se(),E(e)).resolvedPath,l(e),`${t}${f(8).toString("hex")}${i}`);return await ndr(s,r),s}async function ndr(t,i){let r=await gw(t,[t],{leaf:"replace"});try{await r.recheckBeforeWrite(),await ED(r.ioPath),await w(r.ioPath,i,{mode:384,flag:a.O_WRONLY|a.O_CREAT|a.O_EXCL|Ir|Rx})}catch(o){Wz(o,r,t)}finally{await r.close()}}
export{tdr,ndr};

// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{zo,se}from"./chunk-7f9wwz2z.js";import{vH}from"./chunk-fvmpg7f4.js";import{yw,JG}from"./chunk-bvxf13mq.js";import{nF,ag}from"./chunk-v0wzt8pb.js";import{me}from"./chunk-qqdsv32d.js";import{Mo,CA}from"./chunk-d6wdnnxk.js";import{randomBytes as f}from"crypto";import{constants as a}from"fs";import{mkdir as p,writeFile as w}from"fs/promises";import{basename as l,dirname as E,join as n}from"path";var _="tengu_mossy_knuth";async function oco(t,i,r,o){let e=ag();if(!me(_,{safe:!0})){let m=o?n(e,o):e;await p(m,{recursive:!0,mode:448});let c=n(m,`${t}${Date.now()}${i}`);return await w(c,r),c}await p(e,{recursive:!0,mode:448}),nF(e);let s=n(zo(se(),E(e)).resolvedPath,l(e),`${t}${f(8).toString("hex")}${i}`);return await rco(s,r),s}async function rco(t,i){let r=await yw(t,[t],{leaf:"replace"});try{await r.recheckBeforeWrite(),await vH(r.ioPath),await w(r.ioPath,i,{mode:384,flag:a.O_WRONLY|a.O_CREAT|a.O_EXCL|Mo|CA})}catch(o){JG(o,r,t)}finally{await r.close()}}
export{oco,rco};

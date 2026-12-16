// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{n,C,Me}from"./chunk-sdc2yvh4.js";import{X}from"./chunk-gxs6n6hw.js";import{f}from"./chunk-m9cwgt3r.js";import{_,ee}from"./chunk-nr4akrds.js";import{mu}from"./chunk-9kekh9m1.js";import{$p}from"./chunk-106fc3jm.js";import{X$t}from"./chunk-32xg69bh.js";import{rm as p}from"fs/promises";import{join as i}from"path";var a=".pending-wakeup",m=1024,u=f(()=>Me({toolUseId:n().min(1).max(256),scheduledFor:C().int().positive(),chainStartedAt:C().int().nonnegative()}));async function WJt(e,r){let o=i(e,a);try{if(r===void 0){if(await p(o,{force:!0}).then(()=>!0,(s)=>($p(s),!1)))return}await X$t(o,r===void 0?"":_(r))}catch(t){if(!X(t))$p(t)}}async function yKi(e){let r=await mu(i(e,a),m);if(!r)return null;try{let o=u().safeParse(ee(r));return o.success?o.data:null}catch{return null}}
export{WJt,yKi};

// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{n,T,Le}from"./chunk-pkcz3wzh.js";import{Y}from"./chunk-dw4qt6hy.js";import{f}from"./chunk-m2j3hc35.js";import{_,ee}from"./chunk-6h7haswc.js";import{fu}from"./chunk-mwmz1mec.js";import{$p}from"./chunk-y32mf5k1.js";import{AUt}from"./chunk-wcnm32cz.js";import{rm as p}from"fs/promises";import{join as i}from"path";var a=".pending-wakeup",m=1024,u=f(()=>Le({toolUseId:n().min(1).max(256),scheduledFor:T().int().positive(),chainStartedAt:T().int().nonnegative()}));async function pJt(e,r){let o=i(e,a);try{if(r===void 0){if(await p(o,{force:!0}).then(()=>!0,(s)=>($p(s),!1)))return}await AUt(o,r===void 0?"":_(r))}catch(t){if(!Y(t))$p(t)}}async function hqi(e){let r=await fu(i(e,a),m);if(!r)return null;try{let o=u().safeParse(ee(r));return o.success?o.data:null}catch{return null}}
export{pJt,hqi};

// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{N}from"./chunk-kpsx6rkm.js";import{f}from"./chunk-50aq63vs.js";import{a}from"./chunk-maknrb5e.js";import{fp}from"./chunk-3gcbfy7q.js";import{lE}from"./chunk-6bm6jz2w.js";import{j}from"./chunk-0e40zycy.js";import{readFile as s}from"fs/promises";class o{firedSites=new Set;fire(e){if(this.firedSites.has(e))return;this.firedSites.add(e),a("tengu_dead_probe_adopt_ticks_token",{site:f(e)})}reset(){this.firedSites.clear()}}var l=new j(()=>new o);function u(){return l.of(N().host)}function mei(e){u().fire(e)}async function lir(e){try{let t=await s(`/proc/${e}/stat`,"utf-8"),r=t.lastIndexOf(")"),n=t.slice(r+2).split(" "),i=Number(n[19]);return Number.isFinite(i)?i:null}catch{return null}}async function gtn(e,t,r){if(r!==void 0){if(await fp(e,{skipCache:!0})!==r)return}else if(t!==void 0){if(mei("kill_gate"),await lir(e)!==t)return}else return;await lE(e,"SIGTERM",{groupMembersByPidToo:!0}).catch(()=>{})}
export{mei,lir,gtn};

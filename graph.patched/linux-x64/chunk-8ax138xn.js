// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{p}from"./chunk-rmwzrnq2.js";import{N}from"./chunk-jrabtc4a.js";import{l}from"./chunk-xct2rwx3.js";import{um}from"./chunk-7ryvmwr7.js";import{Qb}from"./chunk-v1kyay09.js";import{G}from"./chunk-8fptgj7w.js";import{readFile as s}from"fs/promises";class o{firedSites=new Set;fire(e){if(this.firedSites.has(e))return;this.firedSites.add(e),l("tengu_dead_probe_adopt_ticks_token",{site:p(e)})}reset(){this.firedSites.clear()}}var a=new G(()=>new o);function f(){return a.of(N().host)}function c6i(e){f().fire(e)}async function lNo(e){try{let t=await s(`/proc/${e}/stat`,"utf-8"),r=t.lastIndexOf(")"),n=t.slice(r+2).split(" "),i=Number(n[19]);return Number.isFinite(i)?i:null}catch{return null}}async function MTn(e,t,r){if(r!==void 0){if(await um(e,{skipCache:!0})!==r)return}else if(t!==void 0){if(c6i("kill_gate"),await lNo(e)!==t)return}else return;await Qb(e,"SIGTERM",{groupMembersByPidToo:!0}).catch(()=>{})}
export{c6i,lNo,MTn};

// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{p}from"./chunk-xw6rnqhx.js";import{N}from"./chunk-fq96j556.js";import{l}from"./chunk-8b9dd5cn.js";import{fm}from"./chunk-p19c33ra.js";import{nk}from"./chunk-zcwbv349.js";import{j}from"./chunk-q3r3pmdc.js";import{readFile as s}from"fs/promises";class o{firedSites=new Set;fire(e){if(this.firedSites.has(e))return;this.firedSites.add(e),l("tengu_dead_probe_adopt_ticks_token",{site:p(e)})}reset(){this.firedSites.clear()}}var a=new j(()=>new o);function f(){return a.of(N().host)}function Iqi(e){f().fire(e)}async function MNo(e){return null}async function jCn(e,t,r){if(r!==void 0){if(await fm(e,{skipCache:!0})!==r)return}else if(t!==void 0){if(Iqi("kill_gate"),await MNo(e)!==t)return}else return;await nk(e,"SIGTERM",{groupMembersByPidToo:!0}).catch(()=>{})}
export{Iqi,MNo,jCn};

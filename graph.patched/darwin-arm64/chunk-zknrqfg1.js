// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{N}from"./chunk-bhankhfx.js";import{f}from"./chunk-4kmw6xf3.js";import{l}from"./chunk-twrxk7nz.js";import{mp}from"./chunk-93f0qkkf.js";import{dE}from"./chunk-0sar3p2s.js";import{W}from"./chunk-acvdgrxm.js";import{readFile as s}from"fs/promises";class o{firedSites=new Set;fire(e){if(this.firedSites.has(e))return;this.firedSites.add(e),l("tengu_dead_probe_adopt_ticks_token",{site:f(e)})}reset(){this.firedSites.clear()}}var a=new W(()=>new o);function u(){return a.of(N().host)}function Iti(e){u().fire(e)}async function Uio(e){return null}async function Ntn(e,t,r){if(r!==void 0){if(await mp(e,{skipCache:!0})!==r)return}else if(t!==void 0){if(Iti("kill_gate"),await Uio(e)!==t)return}else return;await dE(e,"SIGTERM",{groupMembersByPidToo:!0}).catch(()=>{})}
export{Iti,Uio,Ntn};

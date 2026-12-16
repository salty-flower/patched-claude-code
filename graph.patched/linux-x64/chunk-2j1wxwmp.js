// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{a}from"./chunk-dwtesng1.js";import{Epr,dol,vpr}from"./chunk-v1kyay09.js";import{O9e,zgr}from"./chunk-qzxj00db.js";import{br}from"./chunk-e7v5b1rc.js";function gBs(){return!1}function b$l(){if(!Epr()||!gBs())return;let e=O9e();zgr(e,()=>Epr()?e:void 0)}function k$l(e,r){return async(o,t)=>{if(o==="project_settings"||o==="local_settings"||o==="skills"){if(gBs()&&await dol(r))return a("job_spare_ensure","ended_on_folder_change"),((...args)=>{const value=import.meta.require(...args);return typeof args[0]==="string"&&args[0].endsWith(".embedded.txt")?value.default:value})("./chunk-n0m2sqqx.js").sendRendezvousMessage({type:"done",outcome:"done",code:0}),br(0,"other"),!0;vpr()}return e(o,t)}}
export{gBs,b$l,k$l};

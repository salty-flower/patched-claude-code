// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{a}from"./chunk-g34f0fj3.js";import{Mmr,Lsl,Dmr}from"./chunk-zcwbv349.js";import{j7e,K_r}from"./chunk-whq6dad7.js";import{br}from"./chunk-872997pb.js";function VBs(){return!1}function VUl(){if(!Mmr()||!VBs())return;let e=j7e();K_r(e,()=>Mmr()?e:void 0)}function KUl(e,r){return async(o,t)=>{if(o==="project_settings"||o==="local_settings"||o==="skills"){if(VBs()&&await Lsl(r))return a("job_spare_ensure","ended_on_folder_change"),((...args)=>{const value=import.meta.require(...args);return typeof args[0]==="string"&&args[0].endsWith(".embedded.txt")?value.default:value})("./chunk-7rycbwra.js").sendRendezvousMessage({type:"done",outcome:"done",code:0}),br(0,"other"),!0;Dmr()}return e(o,t)}}
export{VBs,VUl,KUl};

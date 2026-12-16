// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{KC}from"./chunk-fq96j556.js";import{jd}from"./chunk-zcwbv349.js";import{DJi,NJi}from"./chunk-6mf7j9n9.js";import{$p}from"./chunk-106fc3jm.js";import{j}from"./chunk-q3r3pmdc.js";class i{activePark=null}var d=new j(()=>new i);async function $En(r,e,n,a){if(!jd())return!1;let o=d.of(r),t=await DJi(e,n,a);switch(t.kind){case"refused":return!1;case"already":if(o.activePark?.needs!==e)s(o,e,{tempo:"idle",needs:void 0,detail:""},a);return!0;case"wrote":return s(o,e,t.prior,a),!0}}function s(r,e,n,a){r.activePark?.unsubscribe();let o=KC(()=>{if(jd())return;let t=r.activePark;if(!t||t.needs!==e)return;r.activePark=null,t.unsubscribe(),NJi(e,t.prior,t.storageV5).catch($p)});r.activePark={needs:e,prior:n,storageV5:a,unsubscribe:o}}
export{$En};

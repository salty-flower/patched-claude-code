// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{YO}from"./chunk-bhankhfx.js";import{Mu}from"./chunk-0sar3p2s.js";import{xii,Oii}from"./chunk-gz4h8dyw.js";import{Ju}from"./chunk-asy4ynqg.js";import{W}from"./chunk-acvdgrxm.js";class i{activePark=null}var d=new W(()=>new i);async function Pen(r,e,n,a){if(!Mu())return!1;let o=d.of(r),t=await xii(e,n,a);switch(t.kind){case"refused":return!1;case"already":if(o.activePark?.needs!==e)s(o,e,{tempo:"idle",needs:void 0,detail:""},a);return!0;case"wrote":return s(o,e,t.prior,a),!0}}function s(r,e,n,a){r.activePark?.unsubscribe();let o=YO(()=>{if(Mu())return;let t=r.activePark;if(!t||t.needs!==e)return;r.activePark=null,t.unsubscribe(),Oii(e,t.prior,t.storageV5).catch(Ju)});r.activePark={needs:e,prior:n,storageV5:a,unsubscribe:o}}
export{Pen};

// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{VP}from"./chunk-kpsx6rkm.js";import{Iu}from"./chunk-6bm6jz2w.js";import{rsi,osi}from"./chunk-0yx5hect.js";import{Yu}from"./chunk-nqjwzxrr.js";import{j}from"./chunk-0e40zycy.js";class i{activePark=null}var d=new j(()=>new i);async function gen(r,e,n,a){if(!Iu())return!1;let o=d.of(r),t=await rsi(e,n,a);switch(t.kind){case"refused":return!1;case"already":if(o.activePark?.needs!==e)s(o,e,{tempo:"idle",needs:void 0,detail:""},a);return!0;case"wrote":return s(o,e,t.prior,a),!0}}function s(r,e,n,a){r.activePark?.unsubscribe();let o=VP(()=>{if(Iu())return;let t=r.activePark;if(!t||t.needs!==e)return;r.activePark=null,t.unsubscribe(),osi(e,t.prior,t.storageV5).catch(Yu)});r.activePark={needs:e,prior:n,storageV5:a,unsubscribe:o}}
export{gen};

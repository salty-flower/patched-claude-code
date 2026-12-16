// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{KT}from"./chunk-jrabtc4a.js";import{Wd}from"./chunk-v1kyay09.js";import{P7i,O7i}from"./chunk-8jst0z6t.js";import{$p}from"./chunk-y32mf5k1.js";import{G}from"./chunk-8fptgj7w.js";class i{activePark=null}var d=new G(()=>new i);async function mvn(r,e,n,a){if(!Wd())return!1;let o=d.of(r),t=await P7i(e,n,a);switch(t.kind){case"refused":return!1;case"already":if(o.activePark?.needs!==e)s(o,e,{tempo:"idle",needs:void 0,detail:""},a);return!0;case"wrote":return s(o,e,t.prior,a),!0}}function s(r,e,n,a){r.activePark?.unsubscribe();let o=KT(()=>{if(Wd())return;let t=r.activePark;if(!t||t.needs!==e)return;r.activePark=null,t.unsubscribe(),O7i(e,t.prior,t.storageV5).catch($p)});r.activePark={needs:e,prior:n,storageV5:a,unsubscribe:o}}
export{mvn};

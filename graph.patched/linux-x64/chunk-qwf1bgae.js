// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{ju}from"./chunk-q4qg42g7.js";import{ae}from"./chunk-6bm6jz2w.js";function Cmt(o){let t=ae().loadedModules.find((s)=>s.name===o);return t===void 0||ju(t)}function oFs(){let o=new Map,t=new Map,s=new Set;return{list:(e)=>Cmt(e)?[...o.get(e)?.values()??[]]:[],own:(e)=>{let r=o.get(e)??new Map;return o.set(e,r),r},serverKey:(e)=>t.get(e),ownerOfKey:(e)=>[...t.entries()].find(([,r])=>r===e)?.[0],keyed:(e,r)=>{t.set(e,r),s.add(r)},minted:(e)=>s.has(e),isEmpty:()=>t.size===0,forget:(e)=>{o.delete(e),t.delete(e)}}}var CO=oFs();export{Cmt,oFs,CO};

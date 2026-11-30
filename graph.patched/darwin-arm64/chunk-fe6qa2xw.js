// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Gu}from"./chunk-21mty76x.js";import{ae}from"./chunk-0sar3p2s.js";function Vmt(o){let t=ae().loadedModules.find((s)=>s.name===o);return t===void 0||Gu(t)}function A$s(){let o=new Map,t=new Map,s=new Set;return{list:(e)=>Vmt(e)?[...o.get(e)?.values()??[]]:[],own:(e)=>{let r=o.get(e)??new Map;return o.set(e,r),r},serverKey:(e)=>t.get(e),ownerOfKey:(e)=>[...t.entries()].find(([,r])=>r===e)?.[0],keyed:(e,r)=>{t.set(e,r),s.add(r)},minted:(e)=>s.has(e),isEmpty:()=>t.size===0,forget:(e)=>{o.delete(e),t.delete(e)}}}var xP=A$s();export{Vmt,A$s,xP};

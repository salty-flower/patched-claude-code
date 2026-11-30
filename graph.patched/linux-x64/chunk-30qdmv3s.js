// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{snt,iLt}from"./chunk-xv20h9sv.js";import{E}from"./chunk-jy8bh45d.js";import{hm}from"./chunk-5kq44zrd.js";import{le}from"./chunk-eektcnv0.js";class r{derive;kept=new WeakMap;constructor(t){this.derive=t;le(this,(n)=>{n.kept=new WeakMap})}of(t){let n=snt(),a=iLt(),e=this.kept.get(t)?.deref();if(e?.writeEpoch===n&&e.generation===a&&hm(e.readFrom,t))return e.value;let o=this.derive(t);return this.kept.set(t,new WeakRef({readFrom:t.slice(),writeEpoch:n,generation:a,value:o})),o}}var s=new r((t)=>{let n=[],a=new Map;for(let e of t){if(e?.type!=="attachment")continue;if(n.push(e),!E(e.attachment)){a=void 0;continue}let o=a?.get(e.attachment.type);if(o===void 0)a?.set(e.attachment.type,[e]);else o.push(e)}return{rows:n,byType:a}});function Kh(t,n){let{rows:a,byType:e}=s.of(t);return n===void 0||e===void 0?a:e.get(n)??[]}
export{Kh};

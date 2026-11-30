// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Lke,Gee,yCt}from"./chunk-yc52gktf.js";import{bp}from"./chunk-a43z2hyg.js";function g(n){return n.recurring===!0&&n.finalRunNotice===void 0}function s(n,d,r){let{plugin:o}=n,e=o!==void 0&&Lke();if(e)bp(()=>yCt(o));if(e&&!g(n))Gee(d,void 0,n.agentId?"stays":r);return e}var F9r=(n)=>(d,r)=>{let o=()=>{if(r!==void 0)bp(r)},e=()=>{if(s(d,e,o))return;n(d,o)},i=s(d,e,o);if(!i)n(d,()=>{});return i&&!g(d)},$9r=(n)=>(d,r)=>{let o=new Map;return d.forEach((e)=>{o.set(e.plugin,[...o.get(e.plugin)??[],e])}),[...o].flatMap(([e,i])=>{let u=e===void 0?{}:{plugin:e},t=()=>bp(()=>r(i)),l=()=>{if(s(u,l,t))return;n(i,e,t)},f=s(u,l,t),a=!1,c=!1;if(!f)n(i,e,()=>{if(a=!0,c)t()});return c=!0,f||!a?i.map((p)=>p.id):[]})};export{F9r,$9r};

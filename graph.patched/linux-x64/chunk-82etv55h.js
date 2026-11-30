// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{oe}from"./chunk-c2vd9y8r.js";import{eh,xR}from"./chunk-3h03n3jx.js";import{s7i,pqe,iQ,hyn}from"./chunk-b5rfdjdj.js";function B4n(){let n=eh();return n?{entrypoint:n.toLowerCase().slice(0,64)}:{}}function XDs(){let n=s7i();return n&&!xR()?{session_id:n}:{}}var V9i=3600000;function tMo(){let n=oe().sessionHintsRefusedAt;if(n!==void 0&&Date.now()-n<V9i)return{};return{...B4n(),...XDs()}}function nMo(){oe().sessionHintsRefusedAt=Date.now()}var JDs=["entrypoint","session_id","request_id"],u=new Set(JDs);function rMo(n,s,i){let o=JDs.filter((t)=>i[t]!==void 0);if(n!==400||o.length===0)return[];let e=iQ(s);if(!pqe.test(e))return[];let r=o.filter((t)=>hyn(e,t));if(r.length>0)return r;return Object.keys(i).some((t)=>!u.has(t)&&hyn(e,t))?[]:o}function oDr(n){return n.includes("entrypoint")||n.includes("session_id")}function JFl(n){let{entrypoint:s,session_id:i,request_id:o,...e}=n;return e}
export{B4n,XDs,V9i,tMo,nMo,JDs,rMo,oDr,JFl};

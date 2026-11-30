// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{re}from"./chunk-j80pkvtw.js";import{th,MR}from"./chunk-d3eg5azc.js";import{XXi,TKe,_Q,jyn}from"./chunk-bc84jbbj.js";function R4n(){let n=th();return n?{entrypoint:n.toLowerCase().slice(0,64)}:{}}function SLs(){let n=XXi();return n&&!MR()?{session_id:n}:{}}var FXi=3600000;function lHr(){let n=re().sessionHintsRefusedAt;if(n!==void 0&&Date.now()-n<FXi)return{};return{...R4n(),...SLs()}}function dHr(){re().sessionHintsRefusedAt=Date.now()}var wLs=["entrypoint","session_id","request_id"],u=new Set(wLs);function cHr(n,s,i){let o=wLs.filter((t)=>i[t]!==void 0);if(n!==400||o.length===0)return[];let e=_Q(s);if(!TKe.test(e))return[];let r=o.filter((t)=>jyn(e,t));if(r.length>0)return r;return Object.keys(i).some((t)=>!u.has(t)&&jyn(e,t))?[]:o}function XHo(n){return n.includes("entrypoint")||n.includes("session_id")}function u1l(n){let{entrypoint:s,session_id:i,request_id:o,...e}=n;return e}
export{R4n,SLs,FXi,lHr,dHr,wLs,cHr,XHo,u1l};

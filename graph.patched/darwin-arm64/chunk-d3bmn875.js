// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{de}from"./chunk-rv7c80y7.js";import{Eg,EH}from"./chunk-p6c67wxy.js";import{G8a,yot,wue,M2n}from"./chunk-kqfxgfdw.js";function pbo(){let n=Eg();return n?{entrypoint:n.toLowerCase().slice(0,64)}:{}}function RAi(){let n=G8a();return n&&!EH()?{session_id:n}:{}}var A8a=3600000;function qps(){let n=de().sessionHintsRefusedAt;if(n!==void 0&&Date.now()-n<A8a)return{};return{...pbo(),...RAi()}}function Yps(){de().sessionHintsRefusedAt=Date.now()}var HAi=["entrypoint","session_id","request_id"],u=new Set(HAi);function Xps(n,s,i){let o=HAi.filter((t)=>i[t]!==void 0);if(n!==400||o.length===0)return[];let e=wue(s);if(!yot.test(e))return[];let r=o.filter((t)=>M2n(e,t));if(r.length>0)return r;return Object.keys(i).some((t)=>!u.has(t)&&M2n(e,t))?[]:o}function xar(n){return n.includes("entrypoint")||n.includes("session_id")}function Azd(n){let{entrypoint:s,session_id:i,request_id:o,...e}=n;return e}
export{pbo,RAi,A8a,qps,Yps,HAi,Xps,xar,Azd};

// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{os,bIo,ft}from"./chunk-f7mq22yc.js";import{Ip}from"./chunk-jc2hmmtn.js";import{GA}from"./chunk-3j7e5m2d.js";import{basename as a,dirname as c}from"path";var Rqa=6;function Ynt(e){return e.endsWith(".meta.json")?XR(e):void 0}function XR(e){let d=a(e);if(bIo(d))return;let s=Ip(),t=[d],n=c(e);while(n!==s&&t.length<=Rqa+1){let f=c(n);if(f===n)return;t.unshift(a(n)),n=f}let[r,i,...o]=t;if(n!==s||r===void 0||i===void 0||!os(r)||!os(i)||o.length===0||!o.every(os))return;let u=ft.sidecar(r,i,o);return GA(u)===void 0?u:void 0}function zsr(e){return typeof e==="string"?XR(e):e.key}
export{Rqa,Ynt,XR,zsr};

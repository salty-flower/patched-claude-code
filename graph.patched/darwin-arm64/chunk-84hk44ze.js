// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{sn}from"./chunk-gjwxd6ta.js";import{AI,GC}from"./chunk-jc2hmmtn.js";import{ft}from"./chunk-f7mq22yc.js";import{GA,Pbi}from"./chunk-3j7e5m2d.js";import{qP}from"./chunk-bvtbmjy1.js";import{OW,yO}from"./chunk-bfwvd4wm.js";import{dirname as v,join as a}from"path";import{realpath as f}from"fs";import{promisify as m}from"util";var h=m(f.native);function c(e){return/^[A-Za-z0-9_-]{1,128}$/.test(e)?e:OW(e)||"empty-id"}async function d(e,t,{isRootResolved:n=!1}={}){return n?sn(e):GC(e,qP(t))}async function aql(e,t,n,i){return a(AI(await d(e,n,i)),Jzs(t))}async function lql(e,t,n,i){let o=await d(e,n,i),p=a(AI(o),Jzs(t)),r=yO(o),s=n===void 0?void 0:Moa(r,t);return{path:p,projectKey:r,v5:n===void 0||s===void 0?void 0:{backend:n,key:s}}}function Moa(e,t){let n=ft.dirSyncRecord(e,c(t));return GA(n)===void 0?n:void 0}function Jzs(e){return`${c(e)}${Pbi}`}
export{aql,lql,Moa,Jzs};

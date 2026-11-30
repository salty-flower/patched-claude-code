// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{fn}from"./chunk-1pzcrk77.js";import{J$,LO,lR,vk}from"./chunk-fn7g10bh.js";import{it}from"./chunk-hjax8dv6.js";import{ib,N0s}from"./chunk-3jpq3514.js";import{oP}from"./chunk-y4k2cm2a.js";import{dirname as v,join as a}from"path";import{realpath as f}from"fs";import{promisify as m}from"util";var h=m(f.native);function c(e){return/^[A-Za-z0-9_-]{1,128}$/.test(e)?e:J$(e)||"empty-id"}async function d(e,t,{isRootResolved:n=!1}={}){return n?fn(e):vk(e,oP(t))}async function fqa(e,t,n,i){return a(lR(await d(e,n,i)),Yts(t))}async function pqa(e,t,n,i){let o=await d(e,n,i),p=a(lR(o),Yts(t)),r=LO(o),s=n===void 0?void 0:Mci(r,t);return{path:p,projectKey:r,v5:n===void 0||s===void 0?void 0:{backend:n,key:s}}}function Mci(e,t){let n=it.dirSyncRecord(e,c(t));return ib(n)===void 0?n:void 0}function Yts(e){return`${c(e)}${N0s}`}
export{fqa,pqa,Mci,Yts};

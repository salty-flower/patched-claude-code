// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{fn}from"./chunk-t2dc0fpd.js";import{eU,LP,uR,Tk}from"./chunk-4267p1at.js";import{it}from"./chunk-dym8vc70.js";import{lb,iNs}from"./chunk-2nxxkka9.js";import{aO}from"./chunk-gyh859s9.js";import{dirname as v,join as a}from"path";import{realpath as f}from"fs";import{promisify as m}from"util";var h=m(f.native);function c(e){return/^[A-Za-z0-9_-]{1,128}$/.test(e)?e:eU(e)||"empty-id"}async function d(e,t,{isRootResolved:n=!1}={}){return n?fn(e):Tk(e,aO(t))}async function o4a(e,t,n,i){return a(uR(await d(e,n,i)),nos(t))}async function r4a(e,t,n,i){let o=await d(e,n,i),p=a(uR(o),nos(t)),r=LP(o),s=n===void 0?void 0:Xui(r,t);return{path:p,projectKey:r,v5:n===void 0||s===void 0?void 0:{backend:n,key:s}}}function Xui(e,t){let n=it.dirSyncRecord(e,c(t));return lb(n)===void 0?n:void 0}function nos(e){return`${c(e)}${iNs}`}
export{o4a,r4a,Xui,nos};

// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{posix as o}from"path";var FBe=".ccr-seed",PXl=501,Poo=o.join(FBe,"manifest.json"),S=o.join(FBe,"ready.json"),T=o.join(FBe,"laptop.json"),x=o.join(FBe,"worker.json"),t4e=o.join(FBe,"home","pack.json"),TPn=o.join(FBe,"home","ready.json");var f=o.join(FBe,"overlay.bundle"),s=256,i=500,_=4,c=2,l=1,r=_+c+l,e=200,E=2,A=Math.min(e,i-r-E-e),L=s-r,OXl=400;function htn(n){let t=o.join("/",n.replaceAll("\\","/"));return t===`/${FBe}`||t.startsWith(`/${FBe}/`)}function Ooo(n){return!n.split("/").some((t)=>t===""||t==="."||t==="..")}var R=/^\.\.namedfork$/i;function IXl(n){return n.split("/").some((t)=>R.test(t))}
export{FBe,PXl,Poo,t4e,TPn,OXl,htn,Ooo,IXl};

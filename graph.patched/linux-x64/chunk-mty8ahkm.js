// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{posix as o}from"path";var Mxe=".ccr-seed",fXa=501,QHn=o.join(Mxe,"manifest.json"),S=o.join(Mxe,"ready.json"),T=o.join(Mxe,"laptop.json"),x=o.join(Mxe,"worker.json"),sNe=o.join(Mxe,"home","pack.json"),Gsn=o.join(Mxe,"home","ready.json");var f=o.join(Mxe,"overlay.bundle"),s=256,i=500,_=4,c=2,l=1,r=_+c+l,e=200,E=2,A=Math.min(e,i-r-E-e),L=s-r,pXa=400;function Y1t(n){let t=o.join("/",n.replaceAll("\\","/"));return t===`/${Mxe}`||t.startsWith(`/${Mxe}/`)}function chr(n){return!n.split("/").some((t)=>t===""||t==="."||t==="..")}var R=/^\.\.namedfork$/i;function mXa(n){return n.split("/").some((t)=>R.test(t))}
export{Mxe,fXa,QHn,sNe,Gsn,pXa,Y1t,chr,mXa};

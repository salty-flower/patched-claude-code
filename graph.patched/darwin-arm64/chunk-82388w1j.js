// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{posix as o}from"path";var zxe=".ccr-seed",nQa=501,vNn=o.join(zxe,"manifest.json"),S=o.join(zxe,"ready.json"),T=o.join(zxe,"laptop.json"),x=o.join(zxe,"worker.json"),hNe=o.join(zxe,"home","pack.json"),cin=o.join(zxe,"home","ready.json");var f=o.join(zxe,"overlay.bundle"),s=256,i=500,_=4,c=2,l=1,r=_+c+l,e=200,E=2,A=Math.min(e,i-r-E-e),L=s-r,oQa=400;function SWt(n){let t=o.join("/",n.replaceAll("\\","/"));return t===`/${zxe}`||t.startsWith(`/${zxe}/`)}function Kho(n){return!n.split("/").some((t)=>t===""||t==="."||t==="..")}var R=/^\.\.namedfork$/i;function rQa(n){return n.split("/").some((t)=>R.test(t))}
export{zxe,nQa,vNn,hNe,cin,oQa,SWt,Kho,rQa};

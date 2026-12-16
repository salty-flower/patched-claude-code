// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{posix as o}from"path";var ZUe=".ccr-seed",YQl=501,_ro=o.join(ZUe,"manifest.json"),S=o.join(ZUe,"ready.json"),T=o.join(ZUe,"laptop.json"),x=o.join(ZUe,"worker.json"),f4e=o.join(ZUe,"home","pack.json"),eOn=o.join(ZUe,"home","ready.json");var f=o.join(ZUe,"overlay.bundle"),s=256,i=500,_=4,c=2,l=1,r=_+c+l,e=200,E=2,A=Math.min(e,i-r-E-e),L=s-r,XQl=400;function Gtn(n){let t=o.join("/",n.replaceAll("\\","/"));return t===`/${ZUe}`||t.startsWith(`/${ZUe}/`)}function yro(n){return!n.split("/").some((t)=>t===""||t==="."||t==="..")}var R=/^\.\.namedfork$/i;function JQl(n){return n.split("/").some((t)=>R.test(t))}
export{ZUe,YQl,_ro,f4e,eOn,XQl,Gtn,yro,JQl};

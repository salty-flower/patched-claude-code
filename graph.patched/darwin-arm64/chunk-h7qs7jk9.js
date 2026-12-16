// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{r}from"./chunk-3sgya0kt.js";import{Be}from"./chunk-9vf5ftvd.js";import{Ad}from"./chunk-4bng30xk.js";import{RZl,J5s}from"./chunk-6g5jckse.js";var i=new Map;function WBt(){let e=r.LC_ALL||r.LC_TIME||r.LANG||"";if(i.has(e))return i.get(e);let t=m(e);return i.set(e,t),t}var o=64;function m(e){if(!e||e==="C"||e==="POSIX"||e.length>o)return;let t=Be(Be(e,"."),"@");if(!t)return;let n=t.replaceAll("_","-");try{return new Intl.DateTimeFormat(n),n}catch{return}}function fOn(){return RZl(Ad("timeFormat","auto").value,Ad("timeZone","").value)}function vZl(e,t,n){return J5s(e,t,n,WBt())}
export{WBt,fOn,vZl};

// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{r}from"./chunk-yqe5b9pc.js";import{Be}from"./chunk-s91452mx.js";import{kd}from"./chunk-9vx27860.js";import{cJl,A5s}from"./chunk-8g1penvj.js";var i=new Map;function b1t(){let e=r.LC_ALL||r.LC_TIME||r.LANG||"";if(i.has(e))return i.get(e);let t=m(e);return i.set(e,t),t}var o=64;function m(e){if(!e||e==="C"||e==="POSIX"||e.length>o)return;let t=Be(Be(e,"."),"@");if(!t)return;let n=t.replaceAll("_","-");try{return new Intl.DateTimeFormat(n),n}catch{return}}function FPn(){return cJl(kd("timeFormat","auto").value,kd("timeZone","").value)}function dJl(e,t,n){return A5s(e,t,n,b1t())}
export{b1t,FPn,dJl};

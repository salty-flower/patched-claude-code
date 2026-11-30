// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Fo,za,nk}from"./chunk-t2dc0fpd.js";import{ue}from"./chunk-56dj6qkp.js";import{obn,noa}from"./chunk-mqd0q3z8.js";import{Ok}from"./chunk-bvxf13mq.js";import{isAbsolute as n,resolve as c}from"path";import{pathToFileURL as a}from"url";function tq(r){if(!Ok(r))return null;try{let e=nk(r),t=nk(c(e));if(za(e)||Fo(t)||obn(e)||obn(t))return null;let s=a(e);return s.hostname!==""||noa(s.href)?null:s.href}catch{return null}}function qSr(r){let e=/^file:/i.test(r);if(!e){if(!(r.startsWith("/")&&!Fo(r)))return r}let t=e?r.slice(5):r;if(t.startsWith("//")){if(t=t.slice(2),t==="localhost")t="/";else if(t.startsWith("localhost/"))t=t.slice(9)}let s=t.search(/[#?]/),u=s===-1?"":t.slice(s),l=s===-1?t:t.slice(0,s);if(l==="")return null;try{l=decodeURIComponent(l)}catch{}if(l=h(l),!Ok(l))return null;let f=n(l)?l:c(ue(),l),i=tq(f);if(i===null)return null;let o=i+u;return noa(o)?null:o}function h(r,e=n){if(/^\/[A-Za-z]:(?=[\\/]|$)/.test(r)&&e(r.slice(1)))return r.slice(1);return r}
export{tq,qSr};

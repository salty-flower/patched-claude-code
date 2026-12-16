// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{lr,Hl,Wk}from"./chunk-a47n0g33.js";import{ue}from"./chunk-2am632e4.js";import{m2n,nJa}from"./chunk-w6cjewvr.js";import{lk}from"./chunk-w3wc579h.js";import{isAbsolute as n,resolve as c}from"path";import{pathToFileURL as a}from"url";function EU(r){if(!lk(r))return null;try{let e=Wk(r),t=Wk(c(e));if(Hl(e)||lr(t)||m2n(e)||m2n(t))return null;let s=a(e);return s.hostname!==""||nJa(s.href)?null:s.href}catch{return null}}function E7r(r){let e=/^file:/i.test(r);if(!e){if(!(r.startsWith("/")&&!lr(r)))return r}let t=e?r.slice(5):r;if(t.startsWith("//")){if(t=t.slice(2),t==="localhost")t="/";else if(t.startsWith("localhost/"))t=t.slice(9)}let s=t.search(/[#?]/),u=s===-1?"":t.slice(s),l=s===-1?t:t.slice(0,s);if(l==="")return null;try{l=decodeURIComponent(l)}catch{}if(l=h(l),!lk(l))return null;let f=n(l)?l:c(ue(),l),i=EU(f);if(i===null)return null;let o=i+u;return nJa(o)?null:o}function h(r,e=n){if(/^\/[A-Za-z]:(?=[\\/]|$)/.test(r)&&e(r.slice(1)))return r.slice(1);return r}
export{EU,E7r};

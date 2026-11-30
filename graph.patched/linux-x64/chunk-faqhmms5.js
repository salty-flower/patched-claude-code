// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Nr,za,tk}from"./chunk-1pzcrk77.js";import{ue}from"./chunk-z28tqp6m.js";import{xwn,fta}from"./chunk-ecwdg0s1.js";import{xk}from"./chunk-xygbzv11.js";import{isAbsolute as n,resolve as c}from"path";import{pathToFileURL as a}from"url";function Vq(r){if(!xk(r))return null;try{let e=tk(r),t=tk(c(e));if(za(e)||Nr(t)||xwn(e)||xwn(t))return null;let s=a(e);return s.hostname!==""||fta(s.href)?null:s.href}catch{return null}}function $yo(r){let e=/^file:/i.test(r);if(!e){if(!(r.startsWith("/")&&!Nr(r)))return r}let t=e?r.slice(5):r;if(t.startsWith("//")){if(t=t.slice(2),t==="localhost")t="/";else if(t.startsWith("localhost/"))t=t.slice(9)}let s=t.search(/[#?]/),u=s===-1?"":t.slice(s),l=s===-1?t:t.slice(0,s);if(l==="")return null;try{l=decodeURIComponent(l)}catch{}if(l=h(l),!xk(l))return null;let f=n(l)?l:c(ue(),l),i=Vq(f);if(i===null)return null;let o=i+u;return fta(o)?null:o}function h(r,e=n){if(/^\/[A-Za-z]:(?=[\\/]|$)/.test(r)&&e(r.slice(1)))return r.slice(1);return r}
export{Vq,$yo};

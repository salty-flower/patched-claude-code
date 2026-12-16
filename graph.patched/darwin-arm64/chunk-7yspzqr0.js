// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{lr,Nl,Vk}from"./chunk-gjwxd6ta.js";import{ue}from"./chunk-5yjcdzn6.js";import{Szn,Tel}from"./chunk-55675zgz.js";import{uk}from"./chunk-hy32pez9.js";import{isAbsolute as n,resolve as c}from"path";import{pathToFileURL as a}from"url";function v$(r){if(!uk(r))return null;try{let e=Vk(r),t=Vk(c(e));if(Nl(e)||lr(t)||Szn(e)||Szn(t))return null;let s=a(e);return s.hostname!==""||Tel(s.href)?null:s.href}catch{return null}}function sJr(r){let e=/^file:/i.test(r);if(!e){if(!(r.startsWith("/")&&!lr(r)))return r}let t=e?r.slice(5):r;if(t.startsWith("//")){if(t=t.slice(2),t==="localhost")t="/";else if(t.startsWith("localhost/"))t=t.slice(9)}let s=t.search(/[#?]/),u=s===-1?"":t.slice(s),l=s===-1?t:t.slice(0,s);if(l==="")return null;try{l=decodeURIComponent(l)}catch{}if(l=h(l),!uk(l))return null;let f=n(l)?l:c(ue(),l),i=v$(f);if(i===null)return null;let o=i+u;return Tel(o)?null:o}function h(r,e=n){if(/^\/[A-Za-z]:(?=[\\/]|$)/.test(r)&&e(r.slice(1)))return r.slice(1);return r}
export{v$,sJr};

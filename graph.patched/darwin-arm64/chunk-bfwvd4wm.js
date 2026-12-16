// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{llt}from"./chunk-gjwxd6ta.js";import{Zoe}from"./chunk-g127q04w.js";import{once as c}from"events";import{createWriteStream as d}from"fs";var u=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;function xW(r){if(typeof r!=="string")return null;return u.test(r)?r:null}async function aYt(r,t,n){return p(r,t,"w",n)}async function Ekl(r,t,n){return p(r,t,"a",n)}var f=262144;async function p(r,t,n,i){if(i!==void 0&&i.hoverRestOn&&(n==="w"||t.length>0))return l(i.source,t,n);let o=d(r,{mode:384,flags:n});try{let e="";for(let s of t)if(e+=JSON.stringify(s)+`
`,e.length>=f){let a=o.write(e);if(e="",!a)await c(o,"drain")}if(e!=="")o.write(e);o.end(),await c(o,"finish")}catch(e){throw o.destroy(),e}}async function l(r,t,n){let{backend:i,key:o}=r,e=t.map((a)=>({data:JSON.stringify(a)+`
`}));if(n==="w"){let a=await i.replaceRecords(o,e,{publishDiscipline:"inPlace",mode:384});if(!a.ok)throw Error("transcript stream replace failed",{cause:a.error});return}let s=await i.append(o,e);if(!s.ok)throw Error("transcript stream append failed",{cause:s.error})}var vle=200;function g(r){return Math.abs(Zoe(r)).toString(36)}function wIo(r){return r.replace(/[^a-zA-Z0-9]/g,"-")}function OW(r){let t=wIo(r);if(t.length<=vle)return t;return`${t.slice(0,vle)}-${g(r)}`}function yO(r){return llt()??OW(r)}
export{xW,aYt,Ekl,vle,wIo,OW,yO};

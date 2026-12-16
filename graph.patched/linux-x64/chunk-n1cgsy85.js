// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{jxn}from"./chunk-7txecmf6.js";import{_l}from"./chunk-9fdfdass.js";import{Zt}from"./chunk-7d6q25vq.js";import{uLa,fLa,Dte,HZr,Qpt}from"./chunk-bdv2j0gp.js";var u=Math.ceil(jxn/uLa);async function Bxn(e,a){let r=[],i=new Map,s=null,c=!1,o;for(let n=0;n<u;n++){let l=await HZr(s,e,a,n===0?!0:void 0);if(n===0)o=l.createRefusal;for(let t of l.channels)if(ela(t))r.push({id:t.id,name:_l(Zt(t.name,80)),lastMessageAtMs:t.lastMessageAtMs}),i.set(t.id,Qpt(t.name));if(s=l.nextCursor,s===null)break;c=n===u-1}return{projects:f(r).slice(0,jxn),truncated:c,typedNames:i,...o!==void 0&&{createRefusal:o}}}var XJe="projects_unavailable";function ela(e){return e.callerOwns!==!1&&fLa(e)===null&&Dte.test(e.id)}function f(e){return e.toSorted((a,r)=>(r.lastMessageAtMs??-1)-(a.lastMessageAtMs??-1))}
export{Bxn,XJe,ela};

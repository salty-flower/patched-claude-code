// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{mxn}from"./chunk-c4e5d1zj.js";import{yl}from"./chunk-n1nfzdb5.js";import{Zt}from"./chunk-n6f9474q.js";import{rNa,sNa,Vte,wts,ymt}from"./chunk-4emvr1d8.js";var u=Math.ceil(mxn/rNa);async function pxn(e,a){let r=[],i=new Map,s=null,c=!1,o;for(let n=0;n<u;n++){let l=await wts(s,e,a,n===0?!0:void 0);if(n===0)o=l.createRefusal;for(let t of l.channels)if(kda(t))r.push({id:t.id,name:yl(Zt(t.name,80)),lastMessageAtMs:t.lastMessageAtMs}),i.set(t.id,ymt(t.name));if(s=l.nextCursor,s===null)break;c=n===u-1}return{projects:f(r).slice(0,mxn),truncated:c,typedNames:i,...o!==void 0&&{createRefusal:o}}}var aQe="projects_unavailable";function kda(e){return e.callerOwns!==!1&&sNa(e)===null&&Vte.test(e.id)}function f(e){return e.toSorted((a,r)=>(r.lastMessageAtMs??-1)-(a.lastMessageAtMs??-1))}
export{pxn,aQe,kda};

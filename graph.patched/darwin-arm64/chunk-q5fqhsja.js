// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{i}from"./chunk-8k72f2yb.js";import{mt}from"./chunk-1ap64ez1.js";import{qi}from"./chunk-fcxxxd67.js";function Knn(e){return Array.isArray(e?.names)&&e.names.length>0?{names:e.names,isWholeList:!1}:void 0}function n2a(e,{tools:a,prefixesStillToCome:d,messages:f}){let s=e?.names.filter((o)=>!a.some((n)=>mt(n,o))&&!d.some((n)=>o.startsWith(n)));if(e===void 0||!s?.length)return e;let t=new Set;try{for(let o of f)if(o.type==="assistant"&&Array.isArray(o.message.content)){for(let n of o.message.content)if(qi(n)&&n.type==="tool_use")t.add(n.name)}}catch(o){t.clear(),i(o)}let r=e.names.filter((o)=>!s.includes(o)||t.has(o));return r.length===e.names.length?e:Knn({...e,names:r})}
export{Knn,n2a};

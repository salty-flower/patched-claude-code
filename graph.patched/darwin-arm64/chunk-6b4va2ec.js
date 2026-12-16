// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{mt}from"./chunk-kncwt8ak.js";import{i}from"./chunk-9yd6jbks.js";import{ba}from"./chunk-66shtmdh.js";function U$t(e){return Array.isArray(e?.names)&&e.names.length>0?{names:e.names,isWholeList:!1}:void 0}function u2l(e,{tools:a,prefixesStillToCome:d,messages:f}){let s=e?.names.filter((o)=>!a.some((n)=>mt(n,o))&&!d.some((n)=>o.startsWith(n)));if(e===void 0||!s?.length)return e;let t=new Set;try{for(let o of f)if(o.type==="assistant"&&Array.isArray(o.message.content)){for(let n of o.message.content)if(ba(n)&&n.type==="tool_use")t.add(n.name)}}catch(o){t.clear(),i(o)}let r=e.names.filter((o)=>!s.includes(o)||t.has(o));return r.length===e.names.length?e:U$t({...e,names:r})}
export{U$t,u2l};

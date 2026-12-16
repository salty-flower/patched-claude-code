// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{DV}from"./chunk-kncwt8ak.js";import{r}from"./chunk-3sgya0kt.js";import{nKo,yw}from"./chunk-872997pb.js";import{Xo}from"./chunk-emdn5jqj.js";import{Hd}from"./chunk-j87hc7d8.js";import{wZi}from"./chunk-ht01kbeb.js";import{al}from"./chunk-72bw02zg.js";import{_me}from"./chunk-taxkezs5.js";function eCn(o,e=!1){return l(o,[...al()?_me():[],...nKo()?[yw]:[],...Hd()?(DV()??[]).filter(wZi):[],...e?s():[]])}function s(){return[]}function YDl(o,e){return l(o,[...al()?_me():[],...nKo()&&!r.CLAUDE_CODE_SIMPLE?[yw]:[]].filter((t)=>t.isEnabled()&&!Xo(e,t)))}function l(o,e){if(e.length===0)return o;let t=new Set(o.map((i)=>i.name)),n=e.filter((i)=>!t.has(i.name));return n.length>0?[...o,...n]:o}
export{eCn,YDl};

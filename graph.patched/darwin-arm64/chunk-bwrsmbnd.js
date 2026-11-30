// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{s}from"./chunk-e49737k9.js";import{xW}from"./chunk-1ap64ez1.js";import{xSo,Fce,lk}from"./chunk-yc52gktf.js";import{nd}from"./chunk-4hwj24cg.js";import{gli}from"./chunk-j0cjjpa0.js";import{Fa}from"./chunk-km4qswn9.js";import{Go}from"./chunk-vftxzec0.js";function Ken(o,e=!1){return r(o,[...Fa()?Fce():[],...xSo()?[lk]:[],...nd()?(xW()??[]).filter(gli):[],...e?l():[]])}function l(){return[]}function TNa(o,e){return r(o,[...Fa()?Fce():[],...xSo()&&!s.CLAUDE_CODE_SIMPLE?[lk]:[]].filter((t)=>t.isEnabled()&&!Go(e,t)))}function r(o,e){if(e.length===0)return o;let t=new Set(o.map((i)=>i.name)),n=e.filter((i)=>!t.has(i.name));return n.length>0?[...o,...n]:o}
export{Ken,TNa};

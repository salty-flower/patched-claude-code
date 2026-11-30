// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{s}from"./chunk-xc5r471z.js";import{kj}from"./chunk-3t6577ew.js";import{$yr,Ece,ak}from"./chunk-bqhgd24a.js";import{ed}from"./chunk-1313hwpa.js";import{Cii}from"./chunk-z83g22hx.js";import{Fa}from"./chunk-e8hb663e.js";import{jr}from"./chunk-8v5hnty9.js";function ven(o,e=!1){return r(o,[...Fa()?Ece():[],...$yr()?[ak]:[],...ed()?(kj()??[]).filter(Cii):[],...e?l():[]])}function l(){return[]}function P0a(o,e){return r(o,[...Fa()?Ece():[],...$yr()&&!s.CLAUDE_CODE_SIMPLE?[ak]:[]].filter((t)=>t.isEnabled()&&!jr(e,t)))}function r(o,e){if(e.length===0)return o;let t=new Set(o.map((i)=>i.name)),n=e.filter((i)=>!t.has(i.name));return n.length>0?[...o,...n]:o}
export{ven,P0a};

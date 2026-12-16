// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{EV}from"./chunk-6q7q1ef8.js";import{r}from"./chunk-yqe5b9pc.js";import{Bqo,mw}from"./chunk-e7v5b1rc.js";import{Xo}from"./chunk-eprq3egg.js";import{Cd}from"./chunk-27k1crnk.js";import{KXi}from"./chunk-n9k237kn.js";import{al}from"./chunk-dcvr4a6c.js";import{lme}from"./chunk-12smhn5q.js";function kvn(o,e=!1){return l(o,[...al()?lme():[],...Bqo()?[mw]:[],...Cd()?(EV()??[]).filter(KXi):[],...e?s():[]])}function s(){return[]}function EDl(o,e){return l(o,[...al()?lme():[],...Bqo()&&!r.CLAUDE_CODE_SIMPLE?[mw]:[]].filter((t)=>t.isEnabled()&&!Xo(e,t)))}function l(o,e){if(e.length===0)return o;let t=new Set(o.map((i)=>i.name)),n=e.filter((i)=>!t.has(i.name));return n.length>0?[...o,...n]:o}
export{kvn,EDl};

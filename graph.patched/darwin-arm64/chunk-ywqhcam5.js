// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{c,m,a}from"./chunk-ggw9fgdz.js";import{Oca,Eua}from"./chunk-0sar3p2s.js";import{ee,xA}from"./chunk-rtrpjy8e.js";import{i}from"./chunk-8k72f2yb.js";import{kqi,Eqi}from"./chunk-qevzydtb.js";import{hostname as s}from"os";var d=16;async function V9e(e,r){if(!kqi())return e;let n=null;try{n=await Oca(r)}catch{i(Error("[bridge] Could not read or create the machine id for the machine-id session tag; going on without it"))}if(n===null)return a("bridge_session_machine_tags","no_machine_id"),e;c("bridge_session_machine_tags");let t=e??[];return t.length>=d||t.some((o)=>o.startsWith(Eua))?e:[...t,Eua+n]}var h=128;function pUa(){if(!Eqi())return;try{let e=ee(xA(s()),h).trim();return c("bridge_session_machine_name"),{machine_name:e||null}}catch{return i(Error("[bridge] Could not read the host name to report it")),m("bridge_session_machine_name","build_failed"),{machine_name:null}}}
export{V9e,pUa};

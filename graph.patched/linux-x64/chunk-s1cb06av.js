// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{$rs,xUn}from"./chunk-d68ezyvj.js";import{qd}from"./chunk-n1g14862.js";import{Jxe}from"./chunk-snv7v89f.js";function s1a(o){return o.some(Jmt)}function Jmt(o){return"role"in o.config&&o.config.role==="comms"}function RUn(o){return o.mcpInfo?.role==="comms"}function Qmt(o){if(qd())return o.filter((r)=>!RUn(r));return o}async function idn(o){if(!qd())return;await xUn(o,(r,e)=>$rs(r,e.tools)&&!Jmt(r),{maxWaitMs:Jxe})}
export{s1a,Jmt,RUn,Qmt,idn};

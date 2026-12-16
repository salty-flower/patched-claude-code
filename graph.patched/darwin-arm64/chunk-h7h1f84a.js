// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Sis,TUn}from"./chunk-5drs6j4j.js";import{qd}from"./chunk-e2esaz3h.js";import{mxe}from"./chunk-ykvjz9bc.js";function Uja(o){return o.some(ght)}function ght(o){return"role"in o.config&&o.config.role==="comms"}function CUn(o){return o.mcpInfo?.role==="comms"}function _ht(o){if(qd())return o.filter((r)=>!CUn(r));return o}async function Vdn(o){if(!qd())return;await TUn(o,(r,e)=>Sis(r,e.tools)&&!ght(r),{maxWaitMs:mxe})}
export{Uja,ght,CUn,_ht,Vdn};

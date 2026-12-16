// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{W,ie}from"./chunk-085g9rp2.js";import{pe}from"./chunk-jrabtc4a.js";import{Be}from"./chunk-s91452mx.js";import{ot}from"./chunk-73xzgksk.js";import{y4o}from"./chunk-e7v5b1rc.js";import{E7a,OS,v7a}from"./chunk-tbs0hx41.js";import{xue,Yxe}from"./chunk-n7bcrc1m.js";import{ko}from"./chunk-1d95beg5.js";async function wea(){if(OS()&&v7a())await ie(Promise.resolve(ot().headlessConnectorsAtStart),Yxe())}async function Izs(o,t){if(o.startsWith("claude_ai_"))return wea();try{let r=()=>t().filter((c)=>!E7a(c.config)),e=o.startsWith("mcp__")&&y4o(o,r()),i=e?o:ko(Be(o,":")),n=Date.now()+(e?xue():Math.min(Yxe(),xue()));while((e||OS())&&pe()&&Date.now()<n&&y4o(i,r()))await W(50)}catch{}}function $Vl(o,t,r){if(o===null||!/^\/(claude_ai_|mcp__|[\w-]+:)/.test(o))return null;try{return t()?Izs(o.slice(1),r):null}catch{return Izs(o.slice(1),r)}}
export{wea,Izs,$Vl};

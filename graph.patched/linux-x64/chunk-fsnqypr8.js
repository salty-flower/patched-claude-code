// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{t}from"./chunk-6h7haswc.js";import{Lan,SJo}from"./chunk-1xzs6mgv.js";import{FCn}from"./chunk-60h00vp6.js";import{uqe}from"./chunk-d8588x7h.js";import{ms}from"./chunk-zq960pzd.js";function lAr(e,o,a,r,s){let i=uqe(o,a);if(i&&!ms(i.status)){if(FCn(i.id,e.prompt,r,{kind:"task-notification"}),e.finalRunNotice!==void 0)FCn(i.id,e.finalRunNotice,r,{kind:"task-notification"});s();return}t(`[ScheduledTasks] teammate ${o} gone, removing orphaned cron ${e.id}`),Lan([e.id]).catch((n)=>t(`[ScheduledTasks] failed to remove orphaned cron ${e.id}: ${SJo(n)}`,{level:"error"}))}
export{lAr};

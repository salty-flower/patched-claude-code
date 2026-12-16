// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{t}from"./chunk-nr4akrds.js";import{wln,PQo}from"./chunk-4ccx156t.js";import{fRn}from"./chunk-g04m9ma5.js";import{k3e}from"./chunk-t94xrcvb.js";import{ms}from"./chunk-zq960pzd.js";function pvr(e,o,a,r,s){let i=k3e(o,a);if(i&&!ms(i.status)){if(fRn(i.id,e.prompt,r,{kind:"task-notification"}),e.finalRunNotice!==void 0)fRn(i.id,e.finalRunNotice,r,{kind:"task-notification"});s();return}t(`[ScheduledTasks] teammate ${o} gone, removing orphaned cron ${e.id}`),wln([e.id]).catch((n)=>t(`[ScheduledTasks] failed to remove orphaned cron ${e.id}: ${PQo(n)}`,{level:"error"}))}
export{pvr};

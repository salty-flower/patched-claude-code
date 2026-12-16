// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Qn}from"./chunk-fb4rf69h.js";import{Fr,av,US}from"./chunk-e87mrgwm.js";import{sf}from"./chunk-b8fjhkvc.js";function tWa(n){if(!sf(n))return;let i=av(n).slice(0,-`@${Fr}`.length);for(let[t,e]of Qn().builtinPlugins)if(US(t,i))return e.enabledFromTrustedSettingsOnly===!0?`${t}@${Fr}`:void 0;return}var PW=(n)=>tWa(n)!==void 0;export{tWa,PW};

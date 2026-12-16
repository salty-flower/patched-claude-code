// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Qn}from"./chunk-d69ae81m.js";import{Fr,lE,WS}from"./chunk-0tke9r7c.js";import{lf}from"./chunk-rj49143t.js";function NGa(n){if(!lf(n))return;let i=lE(n).slice(0,-`@${Fr}`.length);for(let[t,e]of Qn().builtinPlugins)if(WS(t,i))return e.enabledFromTrustedSettingsOnly===!0?`${t}@${Fr}`:void 0;return}var Mj=(n)=>NGa(n)!==void 0;export{NGa,Mj};

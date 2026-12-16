// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{r}from"./chunk-3sgya0kt.js";import{$r}from"./chunk-whq6dad7.js";import{Vy}from"./chunk-nk5m17za.js";import{R6n}from"./chunk-ysv8h4hx.js";function Got(s){return r.CLAUDE_CODE_BRIDGE_CHILD_HELD_TO_AUTO&&!Vy(s,"auto")}function Qdr(){if([$r()||{},R6n()].some(({permissions:e})=>e?.disableBypassPermissionsMode==="disable"))return"Bypass permissions mode was disabled by settings";if(Got("bypassPermissions"))return"Bypass permissions mode is not available in a session held to auto mode";return}function XH(){return Qdr()!==void 0}
export{Got,Qdr,XH};

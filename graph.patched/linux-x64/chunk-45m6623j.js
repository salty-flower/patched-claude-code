// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{r}from"./chunk-yqe5b9pc.js";import{$r}from"./chunk-qzxj00db.js";import{Wy}from"./chunk-m89arg9e.js";import{vzn}from"./chunk-kwcppkzf.js";function xot(s){return r.CLAUDE_CODE_BRIDGE_CHILD_HELD_TO_AUTO&&!Wy(s,"auto")}function ulr(){if([$r()||{},vzn()].some(({permissions:e})=>e?.disableBypassPermissionsMode==="disable"))return"Bypass permissions mode was disabled by settings";if(xot("bypassPermissions"))return"Bypass permissions mode is not available in a session held to auto mode";return}function Kx(){return ulr()!==void 0}
export{xot,ulr,Kx};

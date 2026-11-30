// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{s}from"./chunk-xc5r471z.js";import{jv}from"./chunk-rkap53dk.js";import{lo}from"./chunk-xygbzv11.js";function FOt(e){return s.CLAUDE_CODE_BRIDGE_CHILD_HELD_TO_AUTO&&!jv(e,"auto")}function L0r(){if((lo()||{}).permissions?.disableBypassPermissionsMode==="disable")return"Bypass permissions mode was disabled by settings";if(FOt("bypassPermissions"))return"Bypass permissions mode is not available in a session held to auto mode";return}function nC(){return L0r()!==void 0}
export{FOt,L0r,nC};

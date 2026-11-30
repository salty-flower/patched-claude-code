// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{s}from"./chunk-e49737k9.js";import{Wv}from"./chunk-hbrwk192.js";import{dr}from"./chunk-bvxf13mq.js";function dIt(e){return s.CLAUDE_CODE_BRIDGE_CHILD_HELD_TO_AUTO&&!Wv(e,"auto")}function R0o(){if((dr()||{}).permissions?.disableBypassPermissionsMode==="disable")return"Bypass permissions mode was disabled by settings";if(dIt("bypassPermissions"))return"Bypass permissions mode is not available in a session held to auto mode";return}function rA(){return R0o()!==void 0}
export{dIt,R0o,rA};

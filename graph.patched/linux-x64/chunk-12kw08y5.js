// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Rt}from"./chunk-xygbzv11.js";import{sP,gc}from"./chunk-xbdn7s6q.js";function iit(){let e=Rt().defaultShell;if(e==="bash"&&!gc())return"powershell";if(e==="powershell"&&!sP())return"bash";return e??(gc()?"bash":"powershell")}
export{iit};

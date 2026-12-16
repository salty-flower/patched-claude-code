// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Ct}from"./chunk-qzxj00db.js";import{XI,vc}from"./chunk-sseagxpg.js";function UEt(){let e=Ct().defaultShell;if(e==="bash"&&!vc())return"powershell";if(e==="powershell"&&!XI())return"bash";return e??(vc()?"bash":"powershell")}
export{UEt};

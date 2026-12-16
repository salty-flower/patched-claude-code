// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{vt}from"./chunk-whq6dad7.js";import{ZI,Ec}from"./chunk-v8g81cg2.js";function sEt(){let e=vt().defaultShell;if(e==="bash"&&!Ec())return"powershell";if(e==="powershell"&&!ZI())return"bash";return e??(Ec()?"bash":"powershell")}
export{sEt};

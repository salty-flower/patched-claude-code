// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Rt}from"./chunk-bvxf13mq.js";import{lO,yc}from"./chunk-6qr5t1c1.js";function vit(){let e=Rt().defaultShell;if(e==="bash"&&!yc())return"powershell";if(e==="powershell"&&!lO())return"bash";return e??(yc()?"bash":"powershell")}
export{vit};

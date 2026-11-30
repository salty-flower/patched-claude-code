// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{CEe,Zq}from"./chunk-4e8t2rb8.js";var Osr={native:"copied to clipboard","tmux-buffer":"copied to tmux buffer",osc52:"sent to your terminal's clipboard",none:"not copied to clipboard"};async function mbt(e){let o=await Zq(e);if(o)process.stdout.write(o);let t=CEe();return t==="osc52"&&!o?"none":t}
export{Osr,mbt};

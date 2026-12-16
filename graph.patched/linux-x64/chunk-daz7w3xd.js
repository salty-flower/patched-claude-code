// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{ELe,iz}from"./chunk-h3pw5vwr.js";var iHo={native:"copied to clipboard","tmux-buffer":"copied to tmux buffer",osc52:"sent to your terminal's clipboard",none:"not copied to clipboard"};async function w$t(e){let o=await iz(e);if(o)process.stdout.write(o);let t=ELe();return t==="osc52"&&!o?"none":t}
export{iHo,w$t};

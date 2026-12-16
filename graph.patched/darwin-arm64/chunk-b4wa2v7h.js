// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{DMe,fG}from"./chunk-pgbkenz6.js";var SNo={native:"copied to clipboard","tmux-buffer":"copied to tmux buffer",osc52:"sent to your terminal's clipboard",none:"not copied to clipboard"};async function q1t(e){let o=await fG(e);if(o)process.stdout.write(o);let t=DMe();return t==="osc52"&&!o?"none":t}
export{SNo,q1t};

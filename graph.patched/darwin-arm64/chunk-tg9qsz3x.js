// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{BEe,aq}from"./chunk-med2v1nd.js";var wio={native:"copied to clipboard","tmux-buffer":"copied to tmux buffer",osc52:"sent to your terminal's clipboard",none:"not copied to clipboard"};async function Dbt(e){let o=await aq(e);if(o)process.stdout.write(o);let t=BEe();return t==="osc52"&&!o?"none":t}
export{wio,Dbt};

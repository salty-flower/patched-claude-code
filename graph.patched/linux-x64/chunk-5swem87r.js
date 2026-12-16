// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
function $eo(e){let s=e.split(e.startsWith("/")?"/":/[/\\]/).filter((d)=>d!==""),t=s.slice(0,-1).lastIndexOf("dev-mods");return t===-1?void 0:`dev-mods/${s[t+1]}`}
export{$eo};

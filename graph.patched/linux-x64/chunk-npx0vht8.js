// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{createHash as i}from"crypto";var oCn="CLAUDE_BG_CARRIED_PROMPTS_SHA256",s0r=1,e=new Map;function v7i(r){return i("sha256").update(r).digest("hex")}function AWl(r,t){e.set(r,v7i(t))}function i0r(r,t){let n=e.get(r);return n===void 0?t:{...t,[oCn]:n}}function a0r(r){e.delete(r)}
export{oCn,s0r,v7i,AWl,i0r,a0r};

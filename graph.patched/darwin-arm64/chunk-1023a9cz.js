// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{createHash as i}from"crypto";var Rvn="CLAUDE_BG_CARRIED_PROMPTS_SHA256",u0r=1,e=new Map;function YXi(r){return i("sha256").update(r).digest("hex")}function GGl(r,t){e.set(r,YXi(t))}function f0r(r,t){let n=e.get(r);return n===void 0?t:{...t,[Rvn]:n}}function p0r(r){e.delete(r)}
export{Rvn,u0r,YXi,GGl,f0r,p0r};

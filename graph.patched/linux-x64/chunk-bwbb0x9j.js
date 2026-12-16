// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{ot}from"./chunk-73xzgksk.js";var s=null;function OZl(e){let n=s;return s=e,n}function IZl(){return s}var r=null;function MZl(e){let n=r;return r=e,n}async function N1t(e){return await r?.(e)??!1}class b2r extends Error{consent;constructor(e){super("first-party design MCP server requires consent");this.consent=e;this.name="FirstPartyDesignNeedsConsentError"}}var t=null;function DZl(e){let n=t;return t=e,n}function qYs(){return t}function LZl(e){let n=ot();if(n.scopeExpansionDisclosed)return;n.scopeExpansionDisclosed=!0,n.pendingScopeExpansionNotice=e}function Gpa(){let e=ot(),n=e.pendingScopeExpansionNotice;return e.pendingScopeExpansionNotice=void 0,n}function HZl(){let e=Gpa();if(e)process.stderr.write(`${e}
`)}
export{OZl,IZl,MZl,N1t,b2r,DZl,qYs,LZl,Gpa,HZl};

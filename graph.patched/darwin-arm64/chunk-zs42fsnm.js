// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{ft}from"./chunk-tzv1r99n.js";var s=null;function Del(e){let n=s;return s=e,n}function Lel(){return s}var r=null;function Nel(e){let n=r;return r=e,n}async function PYe(e){return await r?.(e)??!1}class fdr extends Error{consent;constructor(e){super("first-party design MCP server requires consent");this.consent=e;this.name="FirstPartyDesignNeedsConsentError"}}var t=null;function Fel(e){let n=t;return t=e,n}function lcs(){return t}function $el(e){let n=ft();if(n.scopeExpansionDisclosed)return;n.scopeExpansionDisclosed=!0,n.pendingScopeExpansionNotice=e}function AEi(){let e=ft(),n=e.pendingScopeExpansionNotice;return e.pendingScopeExpansionNotice=void 0,n}function Uel(){let e=AEi();if(e)process.stderr.write(`${e}
`)}
export{Del,Lel,Nel,PYe,fdr,Fel,lcs,$el,AEi,Uel};

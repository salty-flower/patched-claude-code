// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{ft}from"./chunk-v334rs6j.js";var s=null;function EQa(e){let n=s;return s=e,n}function vQa(){return s}var r=null;function TQa(e){let n=r;return r=e,n}async function _9e(e){return await r?.(e)??!1}class ilo extends Error{consent;constructor(e){super("first-party design MCP server requires consent");this.consent=e;this.name="FirstPartyDesignNeedsConsentError"}}var t=null;function AQa(e){let n=t;return t=e,n}function Bls(){return t}function CQa(e){let n=ft();if(n.scopeExpansionDisclosed)return;n.scopeExpansionDisclosed=!0,n.pendingScopeExpansionNotice=e}function Mbi(){let e=ft(),n=e.pendingScopeExpansionNotice;return e.pendingScopeExpansionNotice=void 0,n}function RQa(){let e=Mbi();if(e)process.stderr.write(`${e}
`)}
export{EQa,vQa,TQa,_9e,ilo,AQa,Bls,CQa,Mbi,RQa};

// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{ot}from"./chunk-fkyy2fbg.js";var s=null;function cnd(e){let n=s;return s=e,n}function und(){return s}var r=null;function fnd(e){let n=r;return r=e,n}async function cWt(e){return await r?.(e)??!1}class gzr extends Error{consent;constructor(e){super("first-party design MCP server requires consent");this.consent=e;this.name="FirstPartyDesignNeedsConsentError"}}var t=null;function pnd(e){let n=t;return t=e,n}function O8s(){return t}function mnd(e){let n=ot();if(n.scopeExpansionDisclosed)return;n.scopeExpansionDisclosed=!0,n.pendingScopeExpansionNotice=e}function qha(){let e=ot(),n=e.pendingScopeExpansionNotice;return e.pendingScopeExpansionNotice=void 0,n}function hnd(){let e=qha();if(e)process.stderr.write(`${e}
`)}
export{cnd,und,fnd,cWt,gzr,pnd,O8s,mnd,qha,hnd};

// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{u5i}from"./chunk-p5t39ss0.js";import{hn,_e,re,q}from"./chunk-1h3emvay.js";import{yAr}from"./chunk-yc07krj7.js";q();var xz=hn(null),eUs=hn(null),Z$e=hn(null);function lJe(){let e=_e(Z$e)?.mcpConnections;if(!e)throw ReferenceError("useMcpConnections cannot be called outside of an <AppStateProvider />");return e}function PPe(){let e=_e(Z$e)?.activePlugins;if(!e)throw ReferenceError("useActivePlugins cannot be called outside of an <AppStateProvider />");return e}function HA(){let e=_e(eUs);if(!e)throw ReferenceError("useAppStateSession cannot be called outside of an <AppStateProvider />");return e}function rr(){return _e(xz)??t()}function t(){throw ReferenceError("useAppState/useSetAppState cannot be called outside of an <AppStateProvider />")}function Z(e){let o=u5i(xz,e,t);return o}function Ir(){return rr().setState}function iQn(){let e=rr();return re(()=>yAr(e.setState),[e])}function ta(e){return u5i(xz,e)}
export{xz,eUs,Z$e,lJe,PPe,HA,rr,Z,Ir,iQn,ta};

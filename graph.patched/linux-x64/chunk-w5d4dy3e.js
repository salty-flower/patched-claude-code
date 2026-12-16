// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{_6i}from"./chunk-wzzejec5.js";import{mn,_e,re,q}from"./chunk-bg0pb9w3.js";import{$br}from"./chunk-ym37c03n.js";q();var vK=mn(null),C$s=mn(null),FUe=mn(null);function XXe(){let e=_e(FUe)?.mcpConnections;if(!e)throw ReferenceError("useMcpConnections cannot be called outside of an <AppStateProvider />");return e}function bMe(){let e=_e(FUe)?.activePlugins;if(!e)throw ReferenceError("useActivePlugins cannot be called outside of an <AppStateProvider />");return e}function RE(){let e=_e(C$s);if(!e)throw ReferenceError("useAppStateSession cannot be called outside of an <AppStateProvider />");return e}function rr(){return _e(vK)??t()}function t(){throw ReferenceError("useAppState/useSetAppState cannot be called outside of an <AppStateProvider />")}function Z(e){let o=_6i(vK,e,t);return o}function Ir(){return rr().setState}function SJn(){let e=rr();return re(()=>$br(e.setState),[e])}function ea(e){return _6i(vK,e)}
export{vK,C$s,FUe,XXe,bMe,RE,rr,Z,Ir,SJn,ea};

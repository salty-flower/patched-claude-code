// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{tr,Vi}from"./chunk-da2eq5at.js";import{we,D,To,I,W}from"./chunk-xmqx6azt.js";W();var _ir=800;function Jme(t,c,u,s=_ir){let n=tr(),o=Vi(),f=I(0),e=I(void 0),l=To(()=>t(!1)),r=we(()=>{if(e.current)e.current(),e.current=void 0},[]);return D(()=>()=>{if(e.current)r(),l()},[r]),we(()=>{let i=o();if(i-f.current<=s&&e.current!==void 0)r(),t(!1),c();else u?.(),t(!0),r(),e.current=n.setTimeout(()=>{t(!1),e.current=void 0},s);f.current=i},[t,c,u,r,n,o,s])}
export{_ir,Jme};

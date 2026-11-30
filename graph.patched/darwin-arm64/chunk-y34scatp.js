// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{to,Ki}from"./chunk-yp26xq50.js";import{we,H,Tr,I,j}from"./chunk-h79psxmv.js";j();var nao=800;function uhe(t,c,u,s=nao){let n=to(),o=Ki(),f=I(0),e=I(void 0),l=Tr(()=>t(!1)),r=we(()=>{if(e.current)e.current(),e.current=void 0},[]);return H(()=>()=>{if(e.current)r(),l()},[r]),we(()=>{let i=o();if(i-f.current<=s&&e.current!==void 0)r(),t(!1),c();else u?.(),t(!0),r(),e.current=n.setTimeout(()=>{t(!1),e.current=void 0},s);f.current=i},[t,c,u,r,n,o,s])}
export{nao,uhe};

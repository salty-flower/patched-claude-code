// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{A}from"./chunk-3rv0y69m.js";import{o}from"./chunk-nqete1ph.js";import{e,s}from"./chunk-md9kes28.js";import{R}from"./chunk-mzagynaj.js";function pD(f){let c=A(3),{action:n}=f,t=n===void 0?"continue":n,i;if(c[0]===R)i=e(o,{bold:!0,children:"Enter"}),c[0]=i;else i=c[0];let r;if(c[1]!==t)r=s(o,{color:"permission",children:["Press ",i," to ",t]}),c[1]=t,c[2]=r;else r=c[2];return r}
export{pD};

// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{k}from"./chunk-tar8jgcy.js";import{zo}from"./chunk-5pn3caxd.js";import{Ye}from"./chunk-s02e5wwd.js";import{e,o}from"./chunk-3p2378yr.js";function Ux(C){let N=k(11),{title:i,children:r,yes:c,no:d,risky:a,onYes:l,onNo:n}=C,s=d===void 0?"No, cancel":d,t;if(N[0]!==s||N[1]!==n||N[2]!==l||N[3]!==a||N[4]!==c)t=e(zo,{confirmLabel:c,cancelLabel:s,risky:a,onConfirm:l,onCancel:n}),N[0]=s,N[1]=n,N[2]=l,N[3]=a,N[4]=c,N[5]=t;else t=N[5];let p;if(N[6]!==r||N[7]!==n||N[8]!==t||N[9]!==i)p=o(Ye,{title:i,onCancel:n,children:[r,t]}),N[6]=r,N[7]=n,N[8]=t,N[9]=i,N[10]=p;else p=N[10];return p}
export{Ux};

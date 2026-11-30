// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{k}from"./chunk-hjx160jg.js";import{zr}from"./chunk-5kv2z0tr.js";import{Ye}from"./chunk-a0fdxkfq.js";import{e,r}from"./chunk-rb9mzt8g.js";function jx(C){let N=k(11),{title:t,children:i,yes:c,no:d,risky:a,onYes:l,onNo:o}=C,s=d===void 0?"No, cancel":d,n;if(N[0]!==s||N[1]!==o||N[2]!==l||N[3]!==a||N[4]!==c)n=e(zr,{confirmLabel:c,cancelLabel:s,risky:a,onConfirm:l,onCancel:o}),N[0]=s,N[1]=o,N[2]=l,N[3]=a,N[4]=c,N[5]=n;else n=N[5];let p;if(N[6]!==i||N[7]!==o||N[8]!==n||N[9]!==t)p=r(Ye,{title:t,onCancel:o,children:[i,n]}),N[6]=i,N[7]=o,N[8]=n,N[9]=t,N[10]=p;else p=N[10];return p}
export{jx};

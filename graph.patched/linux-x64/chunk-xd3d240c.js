// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{E}from"./chunk-xm3ptvhe.js";import{Ts}from"./chunk-43xbezd6.js";import{Ke}from"./chunk-bfncczs5.js";import{e,s}from"./chunk-md9kes28.js";function YT(C){let R=E(12),{title:r,children:t,yes:c,no:N,risky:n,onYes:a,onNo:o}=C,l=N===void 0?"No, cancel":N;const y=n?"warning":"permission";let i;if(R[0]!==l||R[1]!==o||R[2]!==a||R[3]!==n||R[4]!==c)i=e(Ts,{confirmLabel:c,cancelLabel:l,risky:n,onConfirm:a,onCancel:o}),R[0]=l,R[1]=o,R[2]=a,R[3]=n,R[4]=c,R[5]=i;else i=R[5];let f;if(R[6]!==t||R[7]!==o||R[8]!==y||R[9]!==i||R[10]!==r)f=s(Ke,{color:y,title:r,onCancel:o,children:[t,i]}),R[6]=t,R[7]=o,R[8]=y,R[9]=i,R[10]=r,R[11]=f;else f=R[11];return f}
export{YT};

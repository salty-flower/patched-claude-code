// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{k}from"./chunk-tar8jgcy.js";import{Ui}from"./chunk-0dmfp2k8.js";import{Ae}from"./chunk-9ybty2se.js";import{e}from"./chunk-3p2378yr.js";function Ys(K){let C=k(7),{action:w,context:N,fallback:R,description:n,twice:A,parens:r,bold:i,terse:a,format:c}=K,t=Ui(w,N,R);const s=A&&t?`${t} ${t}`:t;let p;if(C[0]!==i||C[1]!==n||C[2]!==c||C[3]!==r||C[4]!==s||C[5]!==a)p=e(Ae,{chord:s,action:n,parens:r,bold:i,terse:a,format:c}),C[0]=i,C[1]=n,C[2]=c,C[3]=r,C[4]=s,C[5]=a,C[6]=p;else p=C[6];return p}
export{Ys};

// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{k}from"./chunk-hjx160jg.js";import{Ui}from"./chunk-pgga0f86.js";import{Ce}from"./chunk-xqh0bxqb.js";import{e}from"./chunk-rb9mzt8g.js";function Xs(K){let C=k(7),{action:w,context:N,fallback:R,description:n,twice:A,parens:r,bold:i,terse:a,format:c}=K,t=Ui(w,N,R);const s=A&&t?`${t} ${t}`:t;let p;if(C[0]!==i||C[1]!==n||C[2]!==c||C[3]!==r||C[4]!==s||C[5]!==a)p=e(Ce,{chord:s,action:n,parens:r,bold:i,terse:a,format:c}),C[0]=i,C[1]=n,C[2]=c,C[3]=r,C[4]=s,C[5]=a,C[6]=p;else p=C[6];return p}
export{Xs};

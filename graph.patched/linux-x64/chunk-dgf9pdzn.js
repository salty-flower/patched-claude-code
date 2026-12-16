// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{E}from"./chunk-xm3ptvhe.js";import{sl}from"./chunk-df25tcyc.js";import{tt}from"./chunk-txfnmjs8.js";import{e}from"./chunk-md9kes28.js";function Gl(h){let N=E(6),{action:x,context:k,fallback:K,description:n,twice:w,parens:r,terse:i,format:a}=h,o=sl(x,k,K);const c=w&&o?`${o} ${o}`:o;let s;if(N[0]!==n||N[1]!==a||N[2]!==r||N[3]!==c||N[4]!==i)s=e(tt,{chord:c,action:n,parens:r,terse:i,format:a}),N[0]=n,N[1]=a,N[2]=r,N[3]=c,N[4]=i,N[5]=s;else s=N[5];return s}
export{Gl};

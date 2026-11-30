// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{n}from"./chunk-da2eq5at.js";import{k}from"./chunk-tar8jgcy.js";import{cd}from"./chunk-s02e5wwd.js";import{e}from"./chunk-3p2378yr.js";function HPn(s){let b=k(3),{children:u,exitActive:o,onInterrupt:x,italic:r}=s,R=o===void 0?!0:o,t=r===void 0?!1:r,{pending:y,keyName:N}=cd(void 0,x,R);const i=y?`Press ${N} again to exit`:u;let a;if(b[0]!==t||b[1]!==i)a=e(n,{dimColor:!0,italic:t,children:i}),b[0]=t,b[1]=i,b[2]=a;else a=b[2];return a}
export{HPn};

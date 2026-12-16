// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{yPo}from"./chunk-9vf5ftvd.js";import{d}from"./chunk-gxs6n6hw.js";import{Yo}from"./chunk-nqete1ph.js";import{A}from"./chunk-3rv0y69m.js";import{st}from"./chunk-djkqeand.js";import{e}from"./chunk-md9kes28.js";import{yo}from"./chunk-mzagynaj.js";function qa(l){let o=A(10),{error:r}=l,c,i;if(o[0]!==r){i=yo;x:{let g=r?d(r).trim():"";if(g===""){i=null;break x}c=yPo(g)}o[0]=r,o[1]=c,o[2]=i}else c=o[1],i=o[2];if(i!==yo)return i;let[f,t]=c,s;if(o[3]!==t)s=t!==""&&e(Yo,{children:t}),o[3]=t,o[4]=s;else s=o[4];let m;if(o[5]!==f)m=e(Yo,{children:f}),o[5]=f,o[6]=m;else m=o[6];let u;if(o[7]!==s||o[8]!==m)u=e(st,{status:"error",detail:s,children:m}),o[7]=s,o[8]=m,o[9]=u;else u=o[9];return u}
export{qa};

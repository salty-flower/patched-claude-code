// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{mIo}from"./chunk-s91452mx.js";import{d}from"./chunk-dw4qt6hy.js";import{Yo}from"./chunk-7p0wxkb1.js";import{E}from"./chunk-xm3ptvhe.js";import{st}from"./chunk-ptaq7psc.js";import{e}from"./chunk-md9kes28.js";import{_o}from"./chunk-2h8j9ypx.js";function Va(l){let o=E(10),{error:r}=l,c,i;if(o[0]!==r){i=_o;w:{let g=r?d(r).trim():"";if(g===""){i=null;break w}c=mIo(g)}o[0]=r,o[1]=c,o[2]=i}else c=o[1],i=o[2];if(i!==_o)return i;let[f,t]=c,s;if(o[3]!==t)s=t!==""&&e(Yo,{children:t}),o[3]=t,o[4]=s;else s=o[4];let m;if(o[5]!==f)m=e(Yo,{children:f}),o[5]=f,o[6]=m;else m=o[6];let u;if(o[7]!==s||o[8]!==m)u=e(st,{status:"error",detail:s,children:m}),o[7]=s,o[8]=m,o[9]=u;else u=o[9];return u}
export{Va};

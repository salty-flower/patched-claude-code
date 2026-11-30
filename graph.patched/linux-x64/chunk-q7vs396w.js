// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Qer}from"./chunk-ep78artf.js";import{d}from"./chunk-8wjf2a0h.js";import{pr}from"./chunk-da2eq5at.js";import{k}from"./chunk-tar8jgcy.js";import{nt}from"./chunk-35835np8.js";import{e}from"./chunk-3p2378yr.js";import{Jn}from"./chunk-5wansapc.js";function Da(l){let o=k(10),{error:r}=l,c,i;if(o[0]!==r){i=Jn;x:{let g=r?d(r).trim():"";if(g===""){i=null;break x}c=Qer(g)}o[0]=r,o[1]=c,o[2]=i}else c=o[1],i=o[2];if(i!==Jn)return i;let[f,t]=c,s;if(o[3]!==t)s=t!==""&&e(pr,{children:t}),o[3]=t,o[4]=s;else s=o[4];let m;if(o[5]!==f)m=e(pr,{children:f}),o[5]=f,o[6]=m;else m=o[6];let u;if(o[7]!==s||o[8]!==m)u=e(nt,{status:"error",detail:s,children:m}),o[7]=s,o[8]=m,o[9]=u;else u=o[9];return u}
export{Da};

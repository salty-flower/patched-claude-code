// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Uto}from"./chunk-rtrpjy8e.js";import{d}from"./chunk-kn4g4q73.js";import{mo}from"./chunk-yp26xq50.js";import{k}from"./chunk-hjx160jg.js";import{ot}from"./chunk-m839d5em.js";import{e}from"./chunk-rb9mzt8g.js";import{Jn}from"./chunk-xq602sdx.js";function Ha(l){let o=k(10),{error:r}=l,c,i;if(o[0]!==r){i=Jn;x:{let g=r?d(r).trim():"";if(g===""){i=null;break x}c=Uto(g)}o[0]=r,o[1]=c,o[2]=i}else c=o[1],i=o[2];if(i!==Jn)return i;let[f,t]=c,s;if(o[3]!==t)s=t!==""&&e(mo,{children:t}),o[3]=t,o[4]=s;else s=o[4];let m;if(o[5]!==f)m=e(mo,{children:f}),o[5]=f,o[6]=m;else m=o[6];let u;if(o[7]!==s||o[8]!==m)u=e(ot,{status:"error",detail:s,children:m}),o[7]=s,o[8]=m,o[9]=u;else u=o[9];return u}
export{Ha};

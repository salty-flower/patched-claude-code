// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{k}from"./chunk-hjx160jg.js";import{n}from"./chunk-yp26xq50.js";import{Qn}from"./chunk-b74q73hk.js";import{e}from"./chunk-rb9mzt8g.js";function Ht(b){let w=k(9),{children:d,tone:c,oneRow:f,settled:i}=b,t=c===void 0?"dim":c,m=f===void 0?!1:f;const a=m?1:void 0,l=t==="dim",s=t==="warning"||t==="error"?t:void 0,R=m?1:void 0;let r;if(w[0]!==d||w[1]!==l||w[2]!==s||w[3]!==R)r=e(n,{dimColor:l,color:s,maxLines:R,children:d}),w[0]=d,w[1]=l,w[2]=s,w[3]=R,w[4]=r;else r=w[4];let h;if(w[5]!==i||w[6]!==a||w[7]!==r)h=e(Qn,{height:a,settled:i,children:r}),w[5]=i,w[6]=a,w[7]=r,w[8]=h;else h=w[8];return h}
export{Ht};

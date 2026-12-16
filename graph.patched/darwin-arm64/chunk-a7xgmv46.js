// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{A}from"./chunk-3rv0y69m.js";import{o}from"./chunk-nqete1ph.js";import{co}from"./chunk-zwwa093v.js";import{e}from"./chunk-md9kes28.js";function jt(b){let w=A(9),{children:d,tone:c,oneRow:f,settled:i}=b,t=c===void 0?"dim":c,m=f===void 0?!1:f;const a=m?1:void 0,l=t==="dim",s=t==="warning"||t==="error"?t:void 0,R=m?1:void 0;let r;if(w[0]!==d||w[1]!==l||w[2]!==s||w[3]!==R)r=e(o,{dimColor:l,color:s,maxLines:R,children:d}),w[0]=d,w[1]=l,w[2]=s,w[3]=R,w[4]=r;else r=w[4];let h;if(w[5]!==i||w[6]!==a||w[7]!==r)h=e(co,{height:a,settled:i,children:r}),w[5]=i,w[6]=a,w[7]=r,w[8]=h;else h=w[8];return h}
export{jt};

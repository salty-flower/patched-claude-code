// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{k}from"./chunk-hjx160jg.js";import{Ze,g,n}from"./chunk-yp26xq50.js";import{e,r}from"./chunk-rb9mzt8g.js";function qT(T){let h=k(10),{children:i,color:o,title:t}=T,f=Ze();const l=f?void 0:"round",m=f?0:1,a=t?1:0;let c;if(h[0]!==o||h[1]!==t)c=t&&e(n,{bold:!0,color:o,children:t}),h[0]=o,h[1]=t,h[2]=c;else c=h[2];let s;if(h[3]!==i||h[4]!==o||h[5]!==l||h[6]!==m||h[7]!==a||h[8]!==c)s=r(g,{borderStyle:l,borderColor:o,flexDirection:"column",paddingX:m,gap:a,children:[c,i]}),h[3]=i,h[4]=o,h[5]=l,h[6]=m,h[7]=a,h[8]=c,h[9]=s;else s=h[9];return s}
export{qT};

// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{k}from"./chunk-tar8jgcy.js";import{Ze,g,n}from"./chunk-da2eq5at.js";import{e,o}from"./chunk-3p2378yr.js";function qT(T){let h=k(10),{children:i,color:r,title:t}=T,f=Ze();const l=f?void 0:"round",m=f?0:1,a=t?1:0;let c;if(h[0]!==r||h[1]!==t)c=t&&e(n,{bold:!0,color:r,children:t}),h[0]=r,h[1]=t,h[2]=c;else c=h[2];let s;if(h[3]!==i||h[4]!==r||h[5]!==l||h[6]!==m||h[7]!==a||h[8]!==c)s=o(g,{borderStyle:l,borderColor:r,flexDirection:"column",paddingX:m,gap:a,children:[c,i]}),h[3]=i,h[4]=r,h[5]=l,h[6]=m,h[7]=a,h[8]=c,h[9]=s;else s=h[9];return s}
export{qT};

// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{E}from"./chunk-xm3ptvhe.js";import{Qe,g,o}from"./chunk-7p0wxkb1.js";import{e,s}from"./chunk-md9kes28.js";function Tx(T){let f=E(10),{children:i,color:r,title:t}=T,R=Qe();const l=R?void 0:"round",m=R?0:1,n=t?1:0;let c;if(f[0]!==r||f[1]!==t)c=t&&e(o,{bold:!0,color:r,children:t}),f[0]=r,f[1]=t,f[2]=c;else c=f[2];let h;if(f[3]!==i||f[4]!==r||f[5]!==l||f[6]!==m||f[7]!==n||f[8]!==c)h=s(g,{borderStyle:l,borderColor:r,flexDirection:"column",paddingX:m,gap:n,children:[c,i]}),f[3]=i,f[4]=r,f[5]=l,f[6]=m,f[7]=n,f[8]=c,f[9]=h;else h=f[9];return h}
export{Tx};

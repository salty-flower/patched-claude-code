// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{HRo,D6e}from"./chunk-6hrapgp6.js";import{A}from"./chunk-3rv0y69m.js";import{o,Mn}from"./chunk-nqete1ph.js";import{e}from"./chunk-md9kes28.js";function n4(H){let y=A(10),{children:r,color:u,bold:m,linkHref:a}=H,l;if(y[0]!==r||y[1]!==a){l=[];let n=0;for(const i of r.matchAll(HRo)){let x=D6e(i[0]);let k=a===void 0?x:a(x);if(k===void 0){continue}if(i.index>n)l.push(r.slice(n,i.index));l.push(e(Mn,{url:k,children:k},i.index)),n=i.index+x.length}let s;if(y[3]!==r||y[4]!==n)s=r.slice(n),y[3]=r,y[4]=n,y[5]=s;else s=y[5];l.push(s);y[0]=r,y[1]=a,y[2]=l}else l=y[2];let s;if(y[6]!==m||y[7]!==u||y[8]!==l)s=e(o,{color:u,bold:m,children:l}),y[6]=m,y[7]=u,y[8]=l,y[9]=s;else s=y[9];return s}
export{n4};

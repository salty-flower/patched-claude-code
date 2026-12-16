// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{TCo,T2e}from"./chunk-c0jscq8h.js";import{E}from"./chunk-xm3ptvhe.js";import{o,Ln}from"./chunk-7p0wxkb1.js";import{e}from"./chunk-md9kes28.js";function Kq(H){let y=E(10),{children:r,color:u,bold:m,linkHref:a}=H,l;if(y[0]!==r||y[1]!==a){l=[];let n=0;for(const i of r.matchAll(TCo)){let x=T2e(i[0]);let k=a===void 0?x:a(x);if(k===void 0){continue}if(i.index>n)l.push(r.slice(n,i.index));l.push(e(Ln,{url:k,children:k},i.index)),n=i.index+x.length}let s;if(y[3]!==r||y[4]!==n)s=r.slice(n),y[3]=r,y[4]=n,y[5]=s;else s=y[5];l.push(s);y[0]=r,y[1]=a,y[2]=l}else l=y[2];let s;if(y[6]!==m||y[7]!==u||y[8]!==l)s=e(o,{color:u,bold:m,children:l}),y[6]=m,y[7]=u,y[8]=l,y[9]=s;else s=y[9];return s}
export{Kq};

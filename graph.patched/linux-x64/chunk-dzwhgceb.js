// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{JJn,fLe}from"./chunk-kk123e34.js";import{k}from"./chunk-tar8jgcy.js";import{n,Rn}from"./chunk-da2eq5at.js";import{e}from"./chunk-3p2378yr.js";function O1(P){let y=k(10),{children:r,color:u,bold:m,linkHref:a}=P,o;if(y[0]!==r||y[1]!==a){o=[];let l=0;for(const i of r.matchAll(JJn)){let x=fLe(i[0]);let b=a===void 0?x:a(x);if(b===void 0){continue}if(i.index>l)o.push(r.slice(l,i.index));o.push(e(Rn,{url:b,children:b},i.index)),l=i.index+x.length}let s;if(y[3]!==r||y[4]!==l)s=r.slice(l),y[3]=r,y[4]=l,y[5]=s;else s=y[5];o.push(s);y[0]=r,y[1]=a,y[2]=o}else o=y[2];let s;if(y[6]!==m||y[7]!==u||y[8]!==o)s=e(n,{color:u,bold:m,children:o}),y[6]=m,y[7]=u,y[8]=o,y[9]=s;else s=y[9];return s}
export{O1};

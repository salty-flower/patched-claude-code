// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{A}from"./chunk-3rv0y69m.js";import{o}from"./chunk-nqete1ph.js";import{s}from"./chunk-md9kes28.js";function ZL(p){let t=A(10),{added:d,removed:e,bold:r}=p;if(d===0&&e===0){return null}let m;if(t[0]!==d||t[1]!==r)m=d>0&&s(o,{color:"diffAddedWord",bold:r,children:["+",d]}),t[0]=d,t[1]=r,t[2]=m;else m=t[2];const f=d>0&&e>0&&" ";let b;if(t[3]!==r||t[4]!==e)b=e>0&&s(o,{color:"diffRemovedWord",bold:r,children:["-",e]}),t[3]=r,t[4]=e,t[5]=b;else b=t[5];let n;if(t[6]!==m||t[7]!==f||t[8]!==b)n=s(o,{children:[m,f,b]}),t[6]=m,t[7]=f,t[8]=b,t[9]=n;else n=t[9];return n}
export{ZL};

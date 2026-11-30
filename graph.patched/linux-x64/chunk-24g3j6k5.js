// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{k}from"./chunk-tar8jgcy.js";import{n}from"./chunk-da2eq5at.js";import{o}from"./chunk-3p2378yr.js";function eO(c){let t=k(10),{added:d,removed:e,bold:r}=c;if(d===0&&e===0){return null}let m;if(t[0]!==d||t[1]!==r)m=d>0&&o(n,{color:"diffAddedWord",bold:r,children:["+",d]}),t[0]=d,t[1]=r,t[2]=m;else m=t[2];const f=d>0&&e>0&&" ";let b;if(t[3]!==r||t[4]!==e)b=e>0&&o(n,{color:"diffRemovedWord",bold:r,children:["-",e]}),t[3]=r,t[4]=e,t[5]=b;else b=t[5];let p;if(t[6]!==m||t[7]!==f||t[8]!==b)p=o(n,{children:[m,f,b]}),t[6]=m,t[7]=f,t[8]=b,t[9]=p;else p=t[9];return p}
export{eO};

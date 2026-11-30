// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{k}from"./chunk-hjx160jg.js";import{n}from"./chunk-yp26xq50.js";import{r}from"./chunk-rb9mzt8g.js";function eP(c){let t=k(10),{added:d,removed:e,bold:o}=c;if(d===0&&e===0){return null}let m;if(t[0]!==d||t[1]!==o)m=d>0&&r(n,{color:"diffAddedWord",bold:o,children:["+",d]}),t[0]=d,t[1]=o,t[2]=m;else m=t[2];const f=d>0&&e>0&&" ";let b;if(t[3]!==o||t[4]!==e)b=e>0&&r(n,{color:"diffRemovedWord",bold:o,children:["-",e]}),t[3]=o,t[4]=e,t[5]=b;else b=t[5];let p;if(t[6]!==m||t[7]!==f||t[8]!==b)p=r(n,{children:[m,f,b]}),t[6]=m,t[7]=f,t[8]=b,t[9]=p;else p=t[9];return p}
export{eP};

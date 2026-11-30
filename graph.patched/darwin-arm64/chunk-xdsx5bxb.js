// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{k}from"./chunk-hjx160jg.js";import{n}from"./chunk-yp26xq50.js";import{e,r}from"./chunk-rb9mzt8g.js";import{A}from"./chunk-xq602sdx.js";function lI(f){let c=k(3),{action:t}=f,o=t===void 0?"continue":t,i;if(c[0]===A)i=e(n,{bold:!0,children:"Enter"}),c[0]=i;else i=c[0];let a;if(c[1]!==o)a=r(n,{color:"permission",children:["Press ",i," to ",o]}),c[1]=o,c[2]=a;else a=c[2];return a}
export{lI};

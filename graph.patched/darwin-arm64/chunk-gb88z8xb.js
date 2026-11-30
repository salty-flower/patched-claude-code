// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{k}from"./chunk-hjx160jg.js";import{nT}from"./chunk-5g45kv81.js";import{ie,e,r}from"./chunk-rb9mzt8g.js";import{Qy,j}from"./chunk-h79psxmv.js";import{A}from"./chunk-xq602sdx.js";j();function M(y){return y?[y]:[]}function N(s,w){let{label:c,value:R,gapAbove:P}=s;return[P&&w>0&&r(nT.Row,{children:[e(ie,{children:" "}),e(ie,{children:""})]},`gap-${w}`),r(nT.Row,{children:[e(ie,{children:c===void 0?"":`${c}:`}),Qy(R)?R:e(ie,{children:R})]},w)]}function Ma(s){let o=k(10),{rows:b,dimLabels:u}=s,d=u===void 0?!1:u,a;if(o[0]!==d)a=d?{dim:!0}:{bold:!0},o[0]=d,o[1]=a;else a=o[1];let m;if(o[2]===A)m={width:"fill"},o[2]=m;else m=o[2];let l;if(o[3]!==a)l=[a,m],o[3]=a,o[4]=l;else l=o[4];let t;if(o[5]!==b)t=b.flatMap(M).flatMap(N),o[5]=b,o[6]=t;else t=o[6];let v;if(o[7]!==l||o[8]!==t)v=e(nT,{columns:l,children:t}),o[7]=l,o[8]=t,o[9]=v;else v=o[9];return v}
export{Ma};

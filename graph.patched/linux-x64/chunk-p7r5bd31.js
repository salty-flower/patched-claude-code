// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{k}from"./chunk-tar8jgcy.js";import{nT}from"./chunk-1746pvev.js";import{ie,e,o}from"./chunk-3p2378yr.js";import{Xy,W}from"./chunk-xmqx6azt.js";import{C}from"./chunk-5wansapc.js";W();function D(y){return y?[y]:[]}function M(s,w){let{label:c,value:R,gapAbove:N}=s;return[N&&w>0&&o(nT.Row,{children:[e(ie,{children:" "}),e(ie,{children:""})]},`gap-${w}`),o(nT.Row,{children:[e(ie,{children:c===void 0?"":`${c}:`}),Xy(R)?R:e(ie,{children:R})]},w)]}function Ma(s){let a=k(10),{rows:b,dimLabels:u}=s,d=u===void 0?!1:u,l;if(a[0]!==d)l=d?{dim:!0}:{bold:!0},a[0]=d,a[1]=l;else l=a[1];let m;if(a[2]===C)m={width:"fill"},a[2]=m;else m=a[2];let t;if(a[3]!==l)t=[l,m],a[3]=l,a[4]=t;else t=a[4];let r;if(a[5]!==b)r=b.flatMap(D).flatMap(M),a[5]=b,a[6]=r;else r=a[6];let v;if(a[7]!==t||a[8]!==r)v=e(nT,{columns:t,children:r}),a[7]=t,a[8]=r,a[9]=v;else v=a[9];return v}
export{Ma};

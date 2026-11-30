// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{k}from"./chunk-hjx160jg.js";import{n}from"./chunk-yp26xq50.js";import{ie,e,r}from"./chunk-rb9mzt8g.js";import{_S,pf,Qy,j}from"./chunk-h79psxmv.js";import{Jn}from"./chunk-xq602sdx.js";j();j();function v(g){return g!==""&&!p(g)}function C(a,h){return r(pf,{children:[h>0&&e(n,{dimColor:!0,children:" \xB7 "}),a]},Qy(a)?a.key??h:h)}function lt(d){let m=k(5),{children:t}=d,i,l;if(m[0]!==t){l=Jn;q:{let s=_S.toArray(t).filter(v);if(s.length===0){l=null;break q}i=s.map(C)}m[0]=t,m[1]=i,m[2]=l}else i=m[1],l=m[2];if(l!==Jn)return l;let y;if(m[3]!==i)y=e(ie,{children:i}),m[3]=i,m[4]=y;else y=m[4];return y}function p(d){return Qy(d)&&[d.props.chord].flat().every((t)=>t==="")}
export{lt};

// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{A}from"./chunk-3rv0y69m.js";import{o}from"./chunk-nqete1ph.js";import{le,e,s}from"./chunk-md9kes28.js";import{Eb,qf,bw,q}from"./chunk-1h3emvay.js";import{yo}from"./chunk-mzagynaj.js";q();q();function v(g){return g!==""&&!f(g)}function C(l,a){return s(qf,{children:[a>0&&e(o,{dimColor:!0,children:" \xB7 "}),l]},bw(l)?l.key??a:a)}function Lt(t){let p=A(5),{children:r}=t,d,c;if(p[0]!==r){c=yo;z:{let m=Eb.toArray(r).filter(v);if(m.length===0){c=null;break z}d=m.map(C)}p[0]=r,p[1]=d,p[2]=c}else d=p[1],c=p[2];if(c!==yo)return c;let y;if(p[3]!==d)y=e(le,{children:d}),p[3]=d,p[4]=y;else y=p[4];return y}function f(t){return bw(t)&&[t.props.chord].flat().every((r)=>r==="")}
export{Lt};

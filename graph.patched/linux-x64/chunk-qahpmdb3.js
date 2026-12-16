// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{E}from"./chunk-xm3ptvhe.js";import{o}from"./chunk-7p0wxkb1.js";import{le,e,s}from"./chunk-md9kes28.js";import{kb,Kf,_w,q}from"./chunk-bg0pb9w3.js";import{_o}from"./chunk-2h8j9ypx.js";q();q();function v(g){return g!==""&&!f(g)}function C(l,a){return s(Kf,{children:[a>0&&e(o,{dimColor:!0,children:" \xB7 "}),l]},_w(l)?l.key??a:a)}function Dt(t){let p=E(5),{children:r}=t,d,c;if(p[0]!==r){c=_o;b:{let m=kb.toArray(r).filter(v);if(m.length===0){c=null;break b}d=m.map(C)}p[0]=r,p[1]=d,p[2]=c}else d=p[1],c=p[2];if(c!==_o)return c;let y;if(p[3]!==d)y=e(le,{children:d}),p[3]=d,p[4]=y;else y=p[4];return y}function f(t){return _w(t)&&[t.props.chord].flat().every((r)=>r==="")}
export{Dt};

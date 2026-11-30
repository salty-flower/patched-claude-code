// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{k}from"./chunk-tar8jgcy.js";import{n}from"./chunk-da2eq5at.js";import{ie,e,o}from"./chunk-3p2378yr.js";import{gS,uf,Xy,W}from"./chunk-xmqx6azt.js";import{Jn}from"./chunk-5wansapc.js";W();W();function v(g){return g!==""&&!p(g)}function C(a,h){return o(uf,{children:[h>0&&e(n,{dimColor:!0,children:" \xB7 "}),a]},Xy(a)?a.key??h:h)}function lt(t){let m=k(5),{children:r}=t,d,l;if(m[0]!==r){l=Jn;q:{let s=gS.toArray(r).filter(v);if(s.length===0){l=null;break q}d=s.map(C)}m[0]=r,m[1]=d,m[2]=l}else d=m[1],l=m[2];if(l!==Jn)return l;let y;if(m[3]!==d)y=e(ie,{children:d}),m[3]=d,m[4]=y;else y=m[4];return y}function p(t){return Xy(t)&&[t.props.chord].flat().every((r)=>r==="")}
export{lt};

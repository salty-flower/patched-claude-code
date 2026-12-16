// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{ud}from"./chunk-fdwa9dhb.js";import{A}from"./chunk-3rv0y69m.js";import{e}from"./chunk-md9kes28.js";import{qf,L,q}from"./chunk-1h3emvay.js";q();function g(C){return{...C}}function fSe(d,o){let c=A(10),S;if(c[0]!==d)S={screen:d,depth:0},c[0]=d,c[1]=S;else S=c[1];let[t,r,p]=ud(S),f,h;if(c[2]!==r)f=()=>()=>r(g),h=[r],c[2]=r,c[3]=f,c[4]=h;else f=c[3],h=c[4];L(f,h);let i;if(c[5]!==p||c[6]!==o||c[7]!==r||c[8]!==t)i={top:t.screen,depth:t.depth,push(O,v){if(p()!==t){return!1}let x={...t,screen:v??t.screen};return r({screen:O,depth:t.depth+1,under:x}),!0},back(){if(p()!==t){return}if(t.under)r(t.under);else o()}},c[5]=p,c[6]=o,c[7]=r,c[8]=t,c[9]=i;else i=c[9];return i}function fAt(d){let t=A(6),{stack:o,children:c}=d;const S=o.depth;let r;if(t[0]!==c||t[1]!==o.top)r=c(o.top),t[0]=c,t[1]=o.top,t[2]=r;else r=t[2];let p;if(t[3]!==o.depth||t[4]!==r)p=e(qf,{children:r},S),t[3]=o.depth,t[4]=r,t[5]=p;else p=t[5];return p}
export{fSe,fAt};

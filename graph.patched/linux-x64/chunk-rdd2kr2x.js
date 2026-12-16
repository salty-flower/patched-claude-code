// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Lu,g,NI}from"./chunk-7p0wxkb1.js";import{eg}from"./chunk-8z8zk56r.js";import{DF}from"./chunk-r8smt0mn.js";import{e}from"./chunk-md9kes28.js";import{_e,lt,Nw,I,q}from"./chunk-bg0pb9w3.js";q();function R(n=!1){"use no memo";let s=_e(DF),[o,t,i,,c]=NI(),r=c(n)??t.isVisible;return[o,r||s,i,c]}function XD({children:n,updatesWhenBackInView:s=!1,isEmpty:o=!1,needsTopInView:t=!1}){"use no memo";let i=_e(eg),c=I(t),r=t||c.current,[V,x,m,a]=R(r),l=I(null),f=I(o),[,p]=Nw((T)=>T+1,0),u=!x;if(l.current===null||!u&&(l.current.props.children!==n||f.current!==o))l.current=e(g,{ref:V,display:o?"none":"flex",children:n});if(!u)f.current=o,c.current=t;let h=i?.columns,w=i?.rows;lt(()=>{if(u&&!r&&m())p()},[h,w,u,r,m]);let{subscribeLayout:z,subscribeFrames:L}=_e(Lu),b=u&&(s||r),d=r?L:z;return lt(()=>{if(!b)return;return d(()=>{if(r?a(!0):m())p()})},[b,r,d,a,m]),l.current}function xF(n){"use no memo";let[s,o]=R(),t=I(n);if(o)t.current=n;return[s,t.current]}
export{XD,xF};

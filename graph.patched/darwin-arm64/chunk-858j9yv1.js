// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Nu,g,UI}from"./chunk-nqete1ph.js";import{tg}from"./chunk-xbx3gjm4.js";import{FF}from"./chunk-r59y5n52.js";import{e}from"./chunk-md9kes28.js";import{_e,lt,Uw,I,q}from"./chunk-1h3emvay.js";q();function R(n=!1){"use no memo";let s=_e(FF),[o,t,i,,c]=UI(),r=c(n)??t.isVisible;return[o,r||s,i,c]}function eM({children:n,updatesWhenBackInView:s=!1,isEmpty:o=!1,needsTopInView:t=!1}){"use no memo";let i=_e(tg),c=I(t),r=t||c.current,[V,x,m,a]=R(r),l=I(null),f=I(o),[,p]=Uw((T)=>T+1,0),u=!x;if(l.current===null||!u&&(l.current.props.children!==n||f.current!==o))l.current=e(g,{ref:V,display:o?"none":"flex",children:n});if(!u)f.current=o,c.current=t;let h=i?.columns,w=i?.rows;lt(()=>{if(u&&!r&&m())p()},[h,w,u,r,m]);let{subscribeLayout:z,subscribeFrames:L}=_e(Nu),b=u&&(s||r),d=r?L:z;return lt(()=>{if(!b)return;return d(()=>{if(r?a(!0):m())p()})},[b,r,d,a,m]),l.current}function PF(n){"use no memo";let[s,o]=R(),t=I(n);if(o)t.current=n;return[s,t.current]}
export{eM,PF};

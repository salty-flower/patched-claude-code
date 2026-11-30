// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{df,g,pI}from"./chunk-da2eq5at.js";import{Wh}from"./chunk-3dssw54v.js";import{xF}from"./chunk-c9g0aw69.js";import{e}from"./chunk-3p2378yr.js";import{Se,Tt,Q_,I,W}from"./chunk-xmqx6azt.js";W();function V(t=!1){"use no memo";let s=Se(xF),[n,r,i,,c]=pI(),o=c(t)??r.isVisible;return[n,o||s,i,c]}function RF({children:t,updatesWhenBackInView:s=!1,isEmpty:n=!1,needsTopInView:r=!1}){"use no memo";let i=Se(Wh),c=I(r),o=r||c.current,[x,y,u,f]=V(o),a=I(t),l=I(n),[,p]=Q_((T)=>T+1,0),m=!y;if(!m)a.current=t,l.current=n,c.current=r;let R=i?.columns,w=i?.rows;Tt(()=>{if(m&&!o&&u())p()},[R,w,m,o,u]);let{subscribeLayout:z,subscribeFrames:L}=Se(df),b=m&&(s||o),d=o?L:z;return Tt(()=>{if(!b)return;return d(()=>{if(o?f(!0):u())p()})},[b,o,d,f,u]),e(g,{ref:x,display:l.current?"none":"flex",children:a.current})}function jD(t){"use no memo";let[s,n]=V(),r=I(t);if(n)r.current=t;return[s,r.current]}
export{RF,jD};

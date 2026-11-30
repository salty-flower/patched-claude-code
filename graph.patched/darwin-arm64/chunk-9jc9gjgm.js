// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{uf,g,pI}from"./chunk-yp26xq50.js";import{Vh}from"./chunk-e1j9x5ga.js";import{MF}from"./chunk-me60edpj.js";import{e}from"./chunk-rb9mzt8g.js";import{Se,Tt,ey,I,j}from"./chunk-h79psxmv.js";j();function V(t=!1){"use no memo";let s=Se(MF),[n,r,i,,c]=pI(),o=c(t)??r.isVisible;return[n,o||s,i,c]}function IF({children:t,updatesWhenBackInView:s=!1,isEmpty:n=!1,needsTopInView:r=!1}){"use no memo";let i=Se(Vh),c=I(r),o=r||c.current,[x,y,u,f]=V(o),a=I(t),l=I(n),[,p]=ey((T)=>T+1,0),m=!y;if(!m)a.current=t,l.current=n,c.current=r;let R=i?.columns,w=i?.rows;Tt(()=>{if(m&&!o&&u())p()},[R,w,m,o,u]);let{subscribeLayout:z,subscribeFrames:L}=Se(uf),b=m&&(s||o),d=o?L:z;return Tt(()=>{if(!b)return;return d(()=>{if(o?f(!0):u())p()})},[b,o,d,f,u]),e(g,{ref:x,display:l.current?"none":"flex",children:a.current})}function WH(t){"use no memo";let[s,n]=V(),r=I(t);if(n)r.current=t;return[s,r.current]}
export{IF,WH};

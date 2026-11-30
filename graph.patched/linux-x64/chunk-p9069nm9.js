// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Y}from"./chunk-jceg1d9f.js";import{D6l,Nv,Jt}from"./chunk-6bm6jz2w.js";import{iq}from"./chunk-g6rqz3sn.js";import{_p}from"./chunk-5hx376da.js";import{wwr,$Tt}from"./chunk-bqhgd24a.js";import{D,te,Q_,W}from"./chunk-xmqx6azt.js";W();function t(){let[o,e]=Q_((i)=>i+1,0);return D(()=>D6l(e),[]),o}function d9o(o,e){return wwr(o)??wwr(e)??Nv()}function PU(o){return Jt(d9o(o.mainLoopModelForSession,o.mainLoopModel))}function m$t(){let o=Y((n)=>n.mainLoopModel),e=Y((n)=>n.mainLoopModelForSession),i=iq(),s=t(),r=_p();return te(()=>$Tt(e,o),[e,o,i,r,s])}function ybt(){let o=Y((n)=>n.mainLoopModel),e=Y((n)=>n.mainLoopModelForSession),i=iq(),s=t(),r=_p();return te(()=>d9o(e,o),[e,o,i,r,s])}function gp(){let o=Y((n)=>n.mainLoopModel),e=Y((n)=>n.mainLoopModelForSession),i=iq(),s=t(),r=_p();return te(()=>PU({mainLoopModel:o,mainLoopModelForSession:e}),[e,o,i,r,s])}
export{d9o,PU,m$t,ybt,gp};

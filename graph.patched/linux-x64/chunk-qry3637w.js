// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{N,ve}from"./chunk-jrabtc4a.js";import{Jl}from"./chunk-e87mrgwm.js";import{Re}from"./chunk-zc52keft.js";var n=new Re(()=>({}));function Mds(e){let{name:r,config:o}=e;return ve()&&o.type==="http"&&o.scope==="dynamic"&&!Jl(o)?n.peek(N())?.vouches?.find(r,o.url):void 0}function d1d(e){let r=n.peek(N())?.vouches?.reachedBy(e);return r?.type==="claude_ai_connector"?r.id:void 0}function c1d(e){return n.peek(N())?.vouches?.serverOf(e)}
export{Mds,d1d,c1d};

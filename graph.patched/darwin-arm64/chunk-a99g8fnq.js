// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{N,Ee}from"./chunk-fq96j556.js";import{Jl}from"./chunk-0tke9r7c.js";import{Re}from"./chunk-3tyvygsn.js";var n=new Re(()=>({}));function kus(e){let{name:r,config:o}=e;return Ee()&&o.type==="http"&&o.scope==="dynamic"&&!Jl(o)?n.peek(N())?.vouches?.find(r,o.url):void 0}function g2d(e){let r=n.peek(N())?.vouches?.reachedBy(e);return r?.type==="claude_ai_connector"?r.id:void 0}function _2d(e){return n.peek(N())?.vouches?.serverOf(e)}
export{kus,g2d,_2d};

// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{nws,Mcn,f_}from"./chunk-yc52gktf.js";import{d}from"./chunk-kn4g4q73.js";import{or}from"./chunk-0sar3p2s.js";import{t}from"./chunk-7f9wwz2z.js";import{i}from"./chunk-8k72f2yb.js";import{Gt,ja}from"./chunk-2zpkqm46.js";import{E8}from"./chunk-wp22qs9n.js";import{ZZr}from"./chunk-v7e75wcb.js";import{Hnn}from"./chunk-eyz5zryc.js";import{p4}from"./chunk-fea4emxv.js";async function $ri(e,o,a,{mayLoad:n=Hnn,...s}={}){try{if(!await ZZr(e,o,a,s))return!1;let r=await n();if(Gt())return ja();if(r){if(!or().builtinPluginsInitialized)E8(),f_("built-ins registered ahead of a vcs raise");await nws(o,a)}return r}catch(r){return t(`mods not loaded ahead of ${e}: ${d(r)}`,{level:"warn"}),!1}}async function pSd(e,o){f_("moved into a mod's working copy"),await p4(()=>Mcn(e,o)).catch(i)}
export{$ri,pSd};

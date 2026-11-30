// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Nys,acn,c_}from"./chunk-bqhgd24a.js";import{d}from"./chunk-8wjf2a0h.js";import{no}from"./chunk-6bm6jz2w.js";import{t}from"./chunk-625sh1p3.js";import{i}from"./chunk-tf0snzjn.js";import{Gt,Wa}from"./chunk-xv20h9sv.js";import{m8}from"./chunk-qp8haja2.js";import{GQo}from"./chunk-8vtejsaz.js";import{pnn}from"./chunk-pbwmkhdn.js";import{i6}from"./chunk-dcyhgxkb.js";async function Bri(e,o,a,{mayLoad:n=pnn,...s}={}){try{if(!await GQo(e,o,a,s))return!1;let r=await n();if(Gt())return Wa();if(r){if(!no().builtinPluginsInitialized)m8(),c_("built-ins registered ahead of a vcs raise");await Nys(o,a)}return r}catch(r){return t(`mods not loaded ahead of ${e}: ${d(r)}`,{level:"warn"}),!1}}async function i_d(e,o){c_("moved into a mod's working copy"),await i6(()=>acn(e,o)).catch(i)}
export{Bri,i_d};

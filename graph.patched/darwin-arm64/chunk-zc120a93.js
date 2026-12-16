// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{d}from"./chunk-gxs6n6hw.js";import{t}from"./chunk-nr4akrds.js";import{i}from"./chunk-9yd6jbks.js";import{$t,Rl}from"./chunk-9kekh9m1.js";import{Qn}from"./chunk-d69ae81m.js";import{$oi,qMn,HS}from"./chunk-872997pb.js";import{ete}from"./chunk-2jw4npxx.js";import{v2s}from"./chunk-dw7dq8xv.js";import{YTn}from"./chunk-kj7k06tw.js";import{vY}from"./chunk-a36fa55j.js";async function w7i(e,o,a,{mayLoad:n=YTn,...s}={}){try{if(!await v2s(e,o,a,s))return!1;let r=await n();if($t())return Rl();if(r){if(!Qn().builtinPluginsInitialized)ete(),HS("built-ins registered ahead of a vcs raise");await $oi(o,a)}return r}catch(r){return t(`mods not loaded ahead of ${e}: ${d(r)}`,{level:"warn"}),!1}}async function Exc(e,o){HS("moved into a mod's working copy"),await vY(()=>qMn(e,o)).catch(i)}
export{w7i,Exc};

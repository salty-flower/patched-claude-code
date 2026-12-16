// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{d}from"./chunk-dw4qt6hy.js";import{t}from"./chunk-6h7haswc.js";import{i}from"./chunk-j9mjsar2.js";import{$t,Cl}from"./chunk-mwmz1mec.js";import{Qn}from"./chunk-fb4rf69h.js";import{Lti,QDn,CS}from"./chunk-e7v5b1rc.js";import{zee}from"./chunk-asg8vz1f.js";import{rWs}from"./chunk-yb5m4570.js";import{SAn}from"./chunk-fp1c77b5.js";import{b7}from"./chunk-c6451kgt.js";async function M3i(e,o,a,{mayLoad:n=SAn,...s}={}){try{if(!await rWs(e,o,a,s))return!1;let r=await n();if($t())return Cl();if(r){if(!Qn().builtinPluginsInitialized)zee(),CS("built-ins registered ahead of a vcs raise");await Lti(o,a)}return r}catch(r){return t(`mods not loaded ahead of ${e}: ${d(r)}`,{level:"warn"}),!1}}async function OCc(e,o){CS("moved into a mod's working copy"),await b7(()=>QDn(e,o)).catch(i)}
export{M3i,OCc};

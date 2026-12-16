// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{n,H,B,x,u,Vo}from"./chunk-sdc2yvh4.js";import{f}from"./chunk-m9cwgt3r.js";import{Ess}from"./chunk-t49pba6k.js";var i=f(()=>B(["allow","deny","ask"])),r=f(()=>u({toolName:n(),ruleContent:n().optional()}));var e=f(()=>B(["userSettings","projectSettings","localSettings","session","cliArg"])),nne=f(()=>Vo("type",[u({type:H("addRules"),rules:x(r()),behavior:i(),destination:e()}),u({type:H("replaceRules"),rules:x(r()),behavior:i(),destination:e()}),u({type:H("removeRules"),rules:x(r()),behavior:i(),destination:e()}),u({type:H("setMode"),mode:Ess(),destination:e()}),u({type:H("addDirectories"),directories:x(n()),destination:e()}),u({type:H("removeDirectories"),directories:x(n()),destination:e()})]));
export{nne};

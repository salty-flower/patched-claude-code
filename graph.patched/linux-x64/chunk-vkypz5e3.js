// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{n,x,B,P,u,Ko}from"./chunk-pkcz3wzh.js";import{f}from"./chunk-m2j3hc35.js";import{fos}from"./chunk-fz6fngnw.js";var i=f(()=>B(["allow","deny","ask"])),r=f(()=>u({toolName:n(),ruleContent:n().optional()}));var e=f(()=>B(["userSettings","projectSettings","localSettings","session","cliArg"])),Vte=f(()=>Ko("type",[u({type:x("addRules"),rules:P(r()),behavior:i(),destination:e()}),u({type:x("replaceRules"),rules:P(r()),behavior:i(),destination:e()}),u({type:x("removeRules"),rules:P(r()),behavior:i(),destination:e()}),u({type:x("setMode"),mode:fos(),destination:e()}),u({type:x("addDirectories"),directories:P(n()),destination:e()}),u({type:x("removeDirectories"),directories:P(n()),destination:e()})]));
export{Vte};

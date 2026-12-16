// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{ac}from"./chunk-4tkfxcgv.js";import{hS}from"./chunk-a85g39f3.js";import{nKl}from"./chunk-t87bbs1q.js";import{pu}from"./chunk-wax323v0.js";import{PY}from"./chunk-t77n7asy.js";function V6s(){return[{type:"text",text:nKl()}]}function GOc(){pu({name:PY,description:`Reference for writing a ${ac} tool script (script API and gotchas, resume, quality patterns, worked examples). Load before authoring a script for a workflow the user already opted into; it does not itself authorize running one.`,menuDescription:"Load the reference for writing Workflow tool scripts",userInvocable:!0,isEnabled:()=>hS(),isNameClosedToRepositories:()=>hS(),async getPromptForCommand(){return V6s()}})}
export{V6s,GOc};

// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Mc}from"./chunk-hwp46vfm.js";import{oy}from"./chunk-7bk2makr.js";import{Xli}from"./chunk-3m17hedw.js";import{Jc}from"./chunk-f6acnxnt.js";import{M4}from"./chunk-dc6qpmpe.js";function $es(){return[{type:"text",text:Xli()}]}function yyd(){Jc({name:M4,description:`Reference for writing a ${Mc} tool script (script API and gotchas, resume, quality patterns, worked examples). Load before authoring a script for a workflow the user already opted into; it does not itself authorize running one.`,menuDescription:"Load the reference for writing Workflow tool scripts",userInvocable:!0,isEnabled:()=>oy(),async getPromptForCommand(){return $es()}})}
export{$es,yyd};

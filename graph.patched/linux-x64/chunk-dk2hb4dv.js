// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{ac}from"./chunk-ndksr4a2.js";import{pS}from"./chunk-2dcgn080.js";import{pVl}from"./chunk-86e9zg3p.js";import{Xu}from"./chunk-zdj540s4.js";import{W7}from"./chunk-n5b1z9tg.js";function azs(){return[{type:"text",text:pVl()}]}function YRc(){Xu({name:W7,description:`Reference for writing a ${ac} tool script (script API and gotchas, resume, quality patterns, worked examples). Load before authoring a script for a workflow the user already opted into; it does not itself authorize running one.`,menuDescription:"Load the reference for writing Workflow tool scripts",userInvocable:!0,isEnabled:()=>pS(),isNameClosedToRepositories:()=>pS(),async getPromptForCommand(){return azs()}})}
export{azs,YRc};

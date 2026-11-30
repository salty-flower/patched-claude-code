// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Lc}from"./chunk-9hwsjstj.js";import{iy}from"./chunk-vexjv0sd.js";import{_ci}from"./chunk-eeastwew.js";import{Ac}from"./chunk-r8dgqc0k.js";import{Uq}from"./chunk-qne4sfyf.js";function ins(){return[{type:"text",text:_ci()}]}function xwd(){Ac({name:Uq,description:`Reference for writing a ${Lc} tool script (script API and gotchas, resume, quality patterns, worked examples). Load before authoring a script for a workflow the user already opted into; it does not itself authorize running one.`,menuDescription:"Load the reference for writing Workflow tool scripts",userInvocable:!0,isEnabled:()=>iy(),async getPromptForCommand(){return ins()}})}
export{ins,xwd};

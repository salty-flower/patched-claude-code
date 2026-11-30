// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{ox,Put}from"./chunk-eyg5twct.js";import{uce,FU,Sd,X2,Uke,g_s}from"./chunk-bqhgd24a.js";async function $cr({toolUseContext:e,forkContextMessages:o,mainThreadAgentDefinition:t}){await Put(e);let{systemPrompt:s,userContext:m,systemContext:r}=g_s()??await a(e,t);return{systemPrompt:s,userContext:m,systemContext:r,toolUseContext:e.modelFacts.model===e.loopModel?e:{...e,modelFacts:Sd(e.loopModel)},forkContextMessages:o,advisorModel:e.getAdvisorSetting()}}async function a(e,o){let[t,s,m]=await Promise.all([e.renderedSystemPrompt??i(e,o),FU(e.session,e.storageV5,e.credentials),uce(e.session,e.options.cacheBreakerPhrase)]);return{systemPrompt:t,userContext:s,systemContext:m}}async function i(e,o){let t=await X2(ox(e),e.modelFacts.model);return Uke({mainThreadAgentDefinition:o,toolUseContext:e,customSystemPrompt:e.options.customSystemPrompt,defaultSystemPrompt:t,appendSystemPrompt:e.options.appendSystemPrompt,model:e.modelFacts.model})}
export{$cr};

// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{dx,Yut}from"./chunk-f73d1hz3.js";import{Cce,jU,wd,r6,eEe,Dys}from"./chunk-yc52gktf.js";async function Suo({toolUseContext:e,forkContextMessages:o,mainThreadAgentDefinition:t}){await Yut(e);let{systemPrompt:s,userContext:m,systemContext:r}=Dys()??await a(e,t);return{systemPrompt:s,userContext:m,systemContext:r,toolUseContext:e.modelFacts.model===e.loopModel?e:{...e,modelFacts:wd(e.loopModel)},forkContextMessages:o,advisorModel:e.getAdvisorSetting()}}async function a(e,o){let[t,s,m]=await Promise.all([e.renderedSystemPrompt??i(e,o),jU(e.session,e.storageV5,e.credentials),Cce(e.session,e.options.cacheBreakerPhrase)]);return{systemPrompt:t,userContext:s,systemContext:m}}async function i(e,o){let t=await r6(dx(e),e.modelFacts.model);return eEe({mainThreadAgentDefinition:o,toolUseContext:e,customSystemPrompt:e.options.customSystemPrompt,defaultSystemPrompt:t,appendSystemPrompt:e.options.appendSystemPrompt,model:e.modelFacts.model})}
export{Suo};

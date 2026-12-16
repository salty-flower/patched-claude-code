// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{NO,Zxt}from"./chunk-yd3z1ysb.js";import{awe,rW,sd,UMn,wY,NDe}from"./chunk-e7v5b1rc.js";async function Tvt({toolUseContext:e,forkContextMessages:o,mainThreadAgentDefinition:t}){await Zxt(e);let{systemPrompt:s,userContext:m,systemContext:r}=UMn()??await a(e,t);return{systemPrompt:s,userContext:m,systemContext:r,toolUseContext:e.modelFacts.model===e.loopModel?e:{...e,modelFacts:sd(e.loopModel)},forkContextMessages:o,advisorModel:e.getAdvisorSetting()}}async function a(e,o){let[t,s,m]=await Promise.all([e.renderedSystemPrompt??i(e,o),rW(e.session,e.storageV5,e.credentials),awe(e.session,e.options.cacheBreakerPhrase)]);return{systemPrompt:t,userContext:s,systemContext:m}}async function i(e,o){let t=await wY(NO(e),e.modelFacts.model);return NDe({mainThreadAgentDefinition:o,toolUseContext:e,customSystemPrompt:e.options.customSystemPrompt,defaultSystemPrompt:t,appendSystemPrompt:e.options.appendSystemPrompt,model:e.modelFacts.model})}
export{Tvt};

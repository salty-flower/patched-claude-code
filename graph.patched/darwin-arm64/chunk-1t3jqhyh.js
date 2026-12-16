// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{WO,Dxt}from"./chunk-0kazk08f.js";import{ywe,dj,sd,DLn,H5,XLe}from"./chunk-872997pb.js";async function GEt({toolUseContext:e,forkContextMessages:o,mainThreadAgentDefinition:t}){await Dxt(e);let{systemPrompt:s,userContext:m,systemContext:r}=DLn()??await a(e,t);return{systemPrompt:s,userContext:m,systemContext:r,toolUseContext:e.modelFacts.model===e.loopModel?e:{...e,modelFacts:sd(e.loopModel)},forkContextMessages:o,advisorModel:e.getAdvisorSetting()}}async function a(e,o){let[t,s,m]=await Promise.all([e.renderedSystemPrompt??i(e,o),dj(e.session,e.storageV5,e.credentials),ywe(e.session,e.options.cacheBreakerPhrase)]);return{systemPrompt:t,userContext:s,systemContext:m}}async function i(e,o){let t=await H5(WO(e),e.modelFacts.model);return XLe({mainThreadAgentDefinition:o,toolUseContext:e,customSystemPrompt:e.options.customSystemPrompt,defaultSystemPrompt:t,appendSystemPrompt:e.options.appendSystemPrompt,model:e.modelFacts.model})}
export{GEt};

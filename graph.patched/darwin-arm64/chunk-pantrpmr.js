// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Vl}from"./chunk-tagf28nt.js";import{J}from"./chunk-84rxvz0x.js";import{H$}from"./chunk-4h9f30dx.js";var TCt=()=>J().loadedModules.some((o)=>!H$(o.args.pluginStorageId)&&Vl(o)&&(o.hooks("prompt.submit")||o.hooks("classic.UserPromptSubmit")));
export{TCt};

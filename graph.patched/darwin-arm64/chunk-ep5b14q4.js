// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
function un(r,o){if(!process.env.SRT_DEBUG)return;let n=o?.level||"info",e="[SandboxDebug]";switch(n){case"error":console.error(`${e} ${r}`);break;case"warn":console.warn(`${e} ${r}`);break;default:console.error(`${e} ${r}`)}}
export{un};

// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Zt}from"./chunk-3t6577ew.js";import{mf}from"./chunk-w7y9vnfg.js";import{he}from"./chunk-gfea5xef.js";function aui(){return he("bot_protected_tengu_virtual_quilt",{safe:!0})}function Fqa(t){if(!aui())return{};return{isDisplayOnly:!0,metaMessages:[`<system-reminder>
The output of /list-agents was shown to the user and not to you.${Zt(t,mf)?` To see what it lists, call ${mf}.`:""}
</system-reminder>`]}}
export{aui,Fqa};

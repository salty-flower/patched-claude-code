// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{AY}from"./chunk-rwjzy6r1.js";import{wD}from"./chunk-0bp3q1nf.js";function hat(e,o){if(AY(e))return;return{uuid:typeof e.source_uuid==="string"&&e.source_uuid?e.source_uuid:o,content:e.prompt,isMeta:Boolean(e.isMeta),origin:wD(e.origin,e.commandMode,e.runId)}}
export{hat};

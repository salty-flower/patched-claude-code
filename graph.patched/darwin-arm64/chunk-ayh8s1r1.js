// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{CE}from"./chunk-kb33k01p.js";function Pqo(o,t){return o.value===!t&&o.source==="payload"&&o.defaultHost?!t:t}function pc(o,t){let r=CE();if(!r)return t;try{return Pqo(r.protectionRead(o,t),t)}catch{return t}}
export{Pqo,pc};

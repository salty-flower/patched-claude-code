// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{$ya}from"./chunk-e7v5b1rc.js";function LUo(e){return e.innerCall!==!0&&!$ya(e)}var RHr=(e)=>({agentType:e||"teammate",source:"built-in"});class nZt{#e=new Map;adopt(e,t,n){this.#e.set(e,{agentId:t,resume:n})}take(e){let t=e===void 0?void 0:this.#e.get(e);if(e!==void 0&&t!==void 0)this.#e.set(e,{...t,resume:void 0});return t}}function xHr(e){return`This call stood for agent ${e}, which stopped when the container was restarted. This call does not resume it and launched nothing. Send agent ${e} a message, or launch a new agent, if you still need the work.`}function KZn(e,t){return`Agent ${e} stopped when the container was restarted. It may have done some or all of its work by then. It was not resumed: ${t}`}
export{LUo,RHr,nZt,xHr,KZn};

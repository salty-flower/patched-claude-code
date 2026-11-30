// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{E}from"./chunk-vp0h7dqq.js";function SUa(e,l){let t=new Map,o=[];if(e===void 0||e===null)return{manifests:t,malformedField:!1,malformedServerNames:o};if(!E(e))return{manifests:t,malformedField:!0,malformedServerNames:o};for(let r of l){if(!Object.hasOwn(e,r))continue;let n=e[r],s=E(n)?n.initializeResult:void 0,i=E(n)&&n.toolsListResult!==null?n.toolsListResult:void 0;if(E(s)&&(i===void 0||E(i)))t.set(r,i===void 0?{initializeResult:s}:{initializeResult:s,toolsListResult:i});else o.push(r)}return{manifests:t,malformedField:!1,malformedServerNames:o}}var d="notifications/tools/list_changed";function l7o(e){return E(e)&&!("id"in e)&&e.method===d}
export{SUa,l7o};

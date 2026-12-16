// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{b}from"./chunk-qyjf3j8y.js";function a1l(e,l){let t=new Map,o=[];if(e===void 0||e===null)return{manifests:t,malformedField:!1,malformedServerNames:o};if(!b(e))return{manifests:t,malformedField:!0,malformedServerNames:o};for(let r of l){if(!Object.hasOwn(e,r))continue;let n=e[r],s=b(n)?n.initializeResult:void 0,i=b(n)&&n.toolsListResult!==null?n.toolsListResult:void 0;if(b(s)&&(i===void 0||b(i)))t.set(r,{initializeResult:s,...i!==void 0&&{toolsListResult:i},...b(n)&&n.replacesTools===!0&&{replacesTools:!0}});else o.push(r)}return{manifests:t,malformedField:!1,malformedServerNames:o}}var d="notifications/tools/list_changed";function ETn(e){return b(e)&&!("id"in e)&&e.method===d}
export{a1l,ETn};

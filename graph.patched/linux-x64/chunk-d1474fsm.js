// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
var Jna={killed:"Stopped because the workflow was stopped",failed:"Stopped because the workflow failed",completed:"Stopped because the workflow finished without waiting for it"},t=new Set(Object.values(Jna));function Y$r(e){return e.endedWithRun!==void 0||e.error!==void 0&&t.has(e.error)}
export{Jna,Y$r};

// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
var Yul="runner-declares";var o_r="diff-finds-nested-repository",Xul="no-repository-checked-out";var Jul="built-in-gh",Qul="built-in-gh-by-default";function Zul(e){return"--runner-declares="+e.join(",")}async function h0c(e){if(!e.startsWith("--runner-declares="))return;let E=e.slice(18).split(","),t=E.includes("diff-finds-nested-repository"),R=!1,n=E.includes("built-in-gh")||E.includes("built-in-gh-by-default")&&"default";if(!t&&!R&&!n)return;let{setRunnerDeclaredBuiltInGh:_,setRunnerDeclaredFreshMachinePerSession:r,setRunnerDeclaredNestedRepositoryDiff:s,setRunnerDeclaredNoRepositoryCheckedOut:i}=await import("./chunk-9jcwxkpv.js");if(t){if(s(!0),E.includes("no-repository-checked-out"))i(!0)}if(R)r(!0);if(n)_(n)}
export{Yul,o_r,Xul,Jul,Qul,Zul,h0c};

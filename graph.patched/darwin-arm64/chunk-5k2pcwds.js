// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
function yU(t){return t?.startsWith("sk-ant-apst01-")??!1}function NIi(t){return yU(t)?{agent_proxy_session_tokens:1}:{}}function Wsl(t){return`Basic ${Buffer.from(`runner:${t}`).toString("base64")}`}function mAs(t,e,n){if(URL.parse(t??"")?.protocol!=="https:"||!yU(e))return n;let r={"Proxy-Authorization":Wsl(e)};return{proxy:{url:t,headers:r,respectNoProxy:!1},tls:{...n.tls,rejectUnauthorized:!0}}}
export{yU,NIi,Wsl,mAs};

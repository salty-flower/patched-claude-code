// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
var KZ="claude.ai ",fX="claude_ai_";function Ln(t){let r=t.replace(/[^a-zA-Z0-9_-]/g,"_");if(t.startsWith("claude.ai "))r=r.replace(/_+/g,"_").replace(/^_|_$/g,"");return r}var e="claudeai_";function RC(t){return Ln(t).toLowerCase().replace(/[-_]+/g,"_").replace(/^_|_$/g,"")}function rKr(t){return`${RC(t)}_`.startsWith("plugin_")}var Teo="client-",Qzo="org-connector-",PEa=128;function lje(t){if(t.length>PEa)return!1;let r=`${RC(t)}_`;return r.startsWith("org_connector_")||r.startsWith("orgconnector_")}function vJt(t){let r=`${RC(t)}_`;return r.startsWith("claude_ai_")||r.startsWith(e)}
export{KZ,fX,Ln,RC,rKr,Teo,Qzo,PEa,lje,vJt};

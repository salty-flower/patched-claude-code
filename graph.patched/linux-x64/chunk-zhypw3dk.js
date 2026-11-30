// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
var LZ="claude.ai ",nX="claude_ai_";function Hn(t){let r=t.replace(/[^a-zA-Z0-9_-]/g,"_");if(t.startsWith("claude.ai "))r=r.replace(/_+/g,"_").replace(/^_|_$/g,"");return r}var e="claudeai_";function RA(t){return Hn(t).toLowerCase().replace(/[-_]+/g,"_").replace(/^_|_$/g,"")}function qKo(t){return`${RA(t)}_`.startsWith("plugin_")}var NZn="client-",r2r="org-connector-",$ba=128;function Xje(t){if(t.length>$ba)return!1;let r=`${RA(t)}_`;return r.startsWith("org_connector_")||r.startsWith("orgconnector_")}function eJt(t){let r=`${RA(t)}_`;return r.startsWith("claude_ai_")||r.startsWith(e)}
export{LZ,nX,Hn,RA,qKo,NZn,r2r,$ba,Xje,eJt};

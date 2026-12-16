// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
var See="claude.ai ",Lq="claude_ai_";function $n(t){let r=t.replace(/[^a-zA-Z0-9_-]/g,"_");if(t.startsWith("claude.ai "))r=r.replace(/_+/g,"_").replace(/^_|_$/g,"");return r}var e="claudeai_";function nS(t){return $n(t).toLowerCase().replace(/[-_]+/g,"_").replace(/^_|_$/g,"")}function $Os(t){return`${nS(t)}_`.startsWith("plugin_")}var dIo="client-",Ubn="org-connector-",rkl=128;function QYe(t){if(t.length>rkl)return!1;let r=`${nS(t)}_`;return r.startsWith("org_connector_")||r.startsWith("orgconnector_")}function Bbn(t){let r=`${nS(t)}_`;return r.startsWith("claude_ai_")||r.startsWith(e)}
export{See,Lq,$n,nS,$Os,dIo,Ubn,rkl,QYe,Bbn};

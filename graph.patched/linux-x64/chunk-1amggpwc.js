// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
var cee="claude.ai ",T5="claude_ai_";function $n(t){let r=t.replace(/[^a-zA-Z0-9_-]/g,"_");if(t.startsWith("claude.ai "))r=r.replace(/_+/g,"_").replace(/^_|_$/g,"");return r}var e="claudeai_";function eS(t){return $n(t).toLowerCase().replace(/[-_]+/g,"_").replace(/^_|_$/g,"")}function cPs(t){return`${eS(t)}_`.startsWith("plugin_")}var sOo="client-",lbn="org-connector-",ISl=128;function U7e(t){if(t.length>ISl)return!1;let r=`${eS(t)}_`;return r.startsWith("org_connector_")||r.startsWith("orgconnector_")}function dbn(t){let r=`${eS(t)}_`;return r.startsWith("claude_ai_")||r.startsWith(e)}
export{cee,T5,$n,eS,cPs,sOo,lbn,ISl,U7e,dbn};

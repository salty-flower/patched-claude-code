// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{De}from"./chunk-7v0685sc.js";function Iao(){let n=De.getFsReadConfig(),e=De.getFsWriteConfig(),d=De.getNetworkRestrictionConfig(),i=e.allowOnly.length>0;return[{id:"excluded_commands",entries:De.getExcludedCommands()},{id:"reads_denied",entries:n.denyOnly},{id:"reads_allowed_anyway",entries:n.denyOnly.length>0?n.allowWithinDeny??[]:[]},{id:"writes_allowed",entries:e.allowOnly},{id:"writes_denied",entries:i?e.denyWithinAllow:[]},{id:"writes_allowed_anyway",entries:i?e.allowWithinDeny??[]:[]},{id:"hosts_allowed",entries:d.allowedHosts??[]},{id:"hosts_denied",entries:d.deniedHosts??[]},{id:"unix_sockets_allowed",entries:De.getAllowUnixSockets()??[]}]}
export{Iao};

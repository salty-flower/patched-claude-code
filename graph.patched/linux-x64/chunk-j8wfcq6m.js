// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Ie}from"./chunk-0f90sfpq.js";function ALo(){let n=Ie.getFsReadConfig(),e=Ie.getFsWriteConfig(),d=Ie.getNetworkRestrictionConfig(),i=e.allowOnly.length>0;return[{id:"excluded_commands",entries:Ie.getExcludedCommands()},{id:"reads_denied",entries:n.denyOnly},{id:"reads_allowed_anyway",entries:n.denyOnly.length>0?n.allowWithinDeny??[]:[]},{id:"writes_allowed",entries:e.allowOnly},{id:"writes_denied",entries:i?e.denyWithinAllow:[]},{id:"writes_allowed_anyway",entries:i?e.allowWithinDeny??[]:[]},{id:"hosts_allowed",entries:d.allowedHosts??[]},{id:"hosts_denied",entries:d.deniedHosts??[]},{id:"unix_sockets_allowed",entries:Ie.getAllowUnixSockets()??[]}]}
export{ALo};

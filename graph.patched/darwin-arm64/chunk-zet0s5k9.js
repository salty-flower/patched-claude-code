// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Oe}from"./chunk-e46qzywj.js";function CDo(){let n=Oe.getFsReadConfig(),e=Oe.getFsWriteConfig(),d=Oe.getNetworkRestrictionConfig(),i=e.allowOnly.length>0;return[{id:"excluded_commands",entries:Oe.getExcludedCommands()},{id:"reads_denied",entries:n.denyOnly},{id:"reads_allowed_anyway",entries:n.denyOnly.length>0?n.allowWithinDeny??[]:[]},{id:"writes_allowed",entries:e.allowOnly},{id:"writes_denied",entries:i?e.denyWithinAllow:[]},{id:"writes_allowed_anyway",entries:i?e.allowWithinDeny??[]:[]},{id:"hosts_allowed",entries:d.allowedHosts??[]},{id:"hosts_denied",entries:d.deniedHosts??[]},{id:"unix_sockets_allowed",entries:Oe.getAllowUnixSockets()??[]}]}
export{CDo};

// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
var e={ended:!1};function KB(){return e.isOff!==void 0}function TYd(){return e.ended||=e.isOff?.()===!0,KB()&&!e.ended}
export{KB,TYd};

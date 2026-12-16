// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
var uZl="managed_mcp_arrived";function fZl(e){return`Claude Code can't suggest another way to sign in unless claude.ai offers it as a connector: Connect it there${e?", get this server's own entry removed (while that entry exists, a connector at the same address may not load in new sessions)":""}, then start a new session.`}function Ero(e,t,s){return`Skipped the last ${t} of ${s} ${e}: the listing is too large. Only about the first 16 MB of a listing is used (less if it has many small values), and only about 1 million characters that are costly to normalize: combining marks, full-width forms, emoji and the like anywhere, and a tool's or prompt's name that is not all ASCII. The server must list fewer or shorter ${e} to get them back.`}
export{uZl,fZl,Ero};

// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
function OGr(e){return`if [ -n "\${${e}:-}" ] && [ -f "\${CLAUDE_SESSION_INGRESS_TOKEN_FILE:-}" ] && [ ! -h "\${CLAUDE_SESSION_INGRESS_TOKEN_FILE:-}" ]; then __ccr_session_token=; { IFS= read -r __ccr_session_token < "\${CLAUDE_SESSION_INGRESS_TOKEN_FILE:-}" || :; } 2>/dev/null; case "$__ccr_session_token" in ""|*[!A-Za-z0-9._-]*) ;; *) ${e}="$__ccr_session_token" ;; esac; unset __ccr_session_token; fi`}function dZl(e=process.env){delete e.CLAUDE_SESSION_INGRESS_TOKEN_FILE}
export{OGr,dZl};

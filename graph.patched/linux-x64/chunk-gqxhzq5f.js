// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{s}from"./chunk-xc5r471z.js";import{ul}from"./chunk-3h03n3jx.js";import{YDe}from"./chunk-g6a069km.js";function lMo(e){return e===void 0||Object.hasOwn(e,"main")}function lL(e){return{kind:"needs_person",feature:"artifacts",...e&&{blocker:e}}}var o=[["switched_off","switched_off"],["no_auth","sign_in"],["no-auth","sign_in"],["asset_upload_http_401","sign_in"],["asset_list_http_401","sign_in"],["asset_delete_http_401","sign_in"],["asset_copy_http_401","sign_in"],["create_status_401","sign_in"],["no_write_access","no_edit_access"],["not_writer","no_edit_access"],["delete_not_owner","owner_only"],["other_org","other_org"],["org_mismatch","other_org"],["network_off","network_off"],["restricted_sandbox","restricted_sandbox"],["egress_blocked"],["policy_denied"],["create_denied"]];function NUe(e){let t=o.find(([n])=>e===n||e?.endsWith(`_${n}`));if(t?.[1]!=="sign_in")return t&&lL(t[1]);return s.CLAUDE_CODE_REMOTE?void 0:s.CLAUDE_CODE_OAUTH_TOKEN&&!ul()?lL():YDe()}
export{lMo,lL,NUe};

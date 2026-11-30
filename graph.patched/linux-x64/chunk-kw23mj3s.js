// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
function hio(t){let e=/^\/uploads\/hearth\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})(\/\1(?:\.[a-z0-9]{1,16})?)?$/.exec(t);if(e===null)return;return e[2]===void 0?"file_id":"file_id_in_own_folder"}
export{hio};

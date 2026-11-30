// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{t}from"./chunk-7f9wwz2z.js";import{s}from"./chunk-e49737k9.js";import{rM}from"./chunk-0sar3p2s.js";var n=!1;function UGe(){let o=s.platform,r="arm64";if(!r){let e=Error("Unsupported architecture: arm64");throw t("Native installer does not support architecture: arm64",{level:"error"}),e}if(n)r="arm64";if(o==="linux"){if(rM.isAndroidEnvironment())return`linux-${r}-android`;if(rM.isMuslEnvironment())return`linux-${r}-musl`}return`${o}-${r}`}
export{UGe};

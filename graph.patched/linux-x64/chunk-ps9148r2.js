// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{t}from"./chunk-625sh1p3.js";import{s}from"./chunk-xc5r471z.js";import{oM}from"./chunk-6bm6jz2w.js";var n=!1;function xze(){let o=s.platform,r="x64";if(!r){let e=Error("Unsupported architecture: x64");throw t("Native installer does not support architecture: x64",{level:"error"}),e}if(n)r="arm64";if(o==="linux"){if(oM.isAndroidEnvironment())return`linux-${r}-android`;if(oM.isMuslEnvironment())return`linux-${r}-musl`}return`${o}-${r}`}
export{xze};

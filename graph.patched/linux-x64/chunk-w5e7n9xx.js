// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{t}from"./chunk-6h7haswc.js";import{r}from"./chunk-yqe5b9pc.js";import{uH}from"./chunk-v1kyay09.js";var s=!1;function Qtt(){let e=r.platform,o="x64";if(!o){let n=Error("Unsupported architecture: x64");throw t("Native installer does not support architecture: x64",{level:"error"}),n}if(s)o="arm64";if(e==="linux"){if(uH.isAndroidEnvironment())return`linux-${o}-android`;if(uH.isMuslEnvironment())return`linux-${o}-musl`}return`${e}-${o}`}
export{Qtt};

// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{t}from"./chunk-nr4akrds.js";import{r}from"./chunk-3sgya0kt.js";import{m0}from"./chunk-zcwbv349.js";var s=!1;function LQe(){let e=r.platform,o="arm64";if(!o){let n=Error("Unsupported architecture: arm64");throw t("Native installer does not support architecture: arm64",{level:"error"}),n}if(s)o="arm64";if(e==="linux"){if(m0.isAndroidEnvironment())return`linux-${o}-android`;if(m0.isMuslEnvironment())return`linux-${o}-musl`}return`${e}-${o}`}
export{LQe};

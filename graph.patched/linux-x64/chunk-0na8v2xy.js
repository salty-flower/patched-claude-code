// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{r}from"./chunk-yqe5b9pc.js";import{homedir as s}from"os";import{isAbsolute as c,join as o}from"path";function i(e){return{env:e?.env??process.env,home:e?.homedir??r.HOME??s()}}function X6d(e){let{env:n,home:t}=i(e);return n.XDG_STATE_HOME??o(t,".local","state")}function WXa(e){let{env:n,home:t}=i(e);return n.XDG_CACHE_HOME??o(t,".cache")}function l6t(e){let{env:n,home:t}=i(e);return n.XDG_DATA_HOME??o(t,".local","share")}function mNe(e){return o(l6t(e),"claude","versions")}function xdr(e){let n=WXa(e),{home:t}=i(e);return o(c(n)?n:o(t,".cache"),"claude","staging")}function Xxe(e){let{home:n}=i(e);return o(n,".local","bin")}
export{X6d,WXa,l6t,mNe,xdr,Xxe};

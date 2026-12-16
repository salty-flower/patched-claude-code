// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{r}from"./chunk-3sgya0kt.js";import{homedir as s}from"os";import{isAbsolute as c,join as o}from"path";function i(e){return{env:e?.env??process.env,home:e?.homedir??r.HOME??s()}}function $8d(e){let{env:n,home:t}=i(e);return n.XDG_STATE_HOME??o(t,".local","state")}function lel(e){let{env:n,home:t}=i(e);return n.XDG_CACHE_HOME??o(t,".cache")}function KKt(e){let{env:n,home:t}=i(e);return n.XDG_DATA_HOME??o(t,".local","share")}function RNe(e){return o(KKt(e),"claude","versions")}function gur(e){let n=lel(e),{home:t}=i(e);return o(c(n)?n:o(t,".cache"),"claude","staging")}function pxe(e){let{home:n}=i(e);return o(n,".local","bin")}
export{$8d,lel,KKt,RNe,gur,pxe};

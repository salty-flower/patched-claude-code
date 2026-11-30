// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
var w={Cache:Map};function Gd(n){let t;return function(...e){let o=n;if(o)n=void 0,t=o.apply(this,e);return t}}function s(n){return typeof n==="string"?Object.keys({[n]:0})[0]:n}function Jr(n,t){function e(...o){let i=t?t.apply(this,o):o[0],{cache:u}=e,c=u.has(i),k=c?u.get(i):n.apply(this,o);if(!c)e.cache=u.set(s(i),k)??u;return k}return e.cache=new w.Cache,e}
export{Gd,Jr};

// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
var c={USD:"$",EUR:"\u20AC",GBP:"\xA3",JPY:"\xA5",BRL:"R$",CAD:"CA$",AUD:"A$",NZD:"NZ$",SGD:"S$"},s=new Set(["JPY","KRW","VND"]);function QGt(e){let r=e.toUpperCase();return c[r]??`${r} `}function Ma(e,r,i="precise"){let o=r.toUpperCase(),t=QGt(o);if(s.has(o))return`${t}${Math.round(e).toLocaleString("en-US")}`;let n=e/100;if(i==="whole")return`${t}${Math.round(n).toLocaleString("en-US")}`;if(i==="fit"&&n%1===0)return`${t}${n.toLocaleString("en-US")}`;return`${t}${n.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2})}`}function Ute(...e){return e.every((r)=>r==null||r%100===0)?"fit":"precise"}
export{QGt,Ma,Ute};

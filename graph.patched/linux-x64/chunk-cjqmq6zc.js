// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{E}from"./chunk-xm3ptvhe.js";import{eg}from"./chunk-8z8zk56r.js";import{mn,_e,q}from"./chunk-bg0pb9w3.js";q();var iy=mn(null);function kl(){return _e(iy)!==null}function Ws(r){let t=E(3),o=_e(iy),n;if(t[0]!==o||t[1]!==r)n=o?{rows:o.rows,columns:o.columns}:r,t[0]=o,t[1]=r,t[2]=n;else n=t[2];return n}function TR(){return _e(iy)?.scrollViewport??null}function NUe(){return _e(iy)?.claimScrollBox??null}q();function ze(){let r=_e(eg);if(!r)throw Error("useTerminalSize must be used within an Ink App component");return r}
export{iy,kl,Ws,TR,NUe,ze};

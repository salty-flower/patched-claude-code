// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{s}from"./chunk-xc5r471z.js";import{A}from"./chunk-04a43aph.js";import{homedir as r}from"os";import{join as o}from"path";function Uvi(){if(A()==="windows"&&s.APPDATA)return o(s.APPDATA,"gcloud");return o(r(),".config","gcloud")}function fco(){return s.CLOUDSDK_CONFIG||Uvi()}
export{Uvi,fco};

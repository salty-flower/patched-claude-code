// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{s}from"./chunk-e49737k9.js";import{C}from"./chunk-qg37gakr.js";import{homedir as r}from"os";import{join as o}from"path";function HCi(){if(C()==="windows"&&s.APPDATA)return o(s.APPDATA,"gcloud");return o(r(),".config","gcloud")}function Sur(){return s.CLOUDSDK_CONFIG||HCi()}
export{HCi,Sur};

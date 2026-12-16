// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{r}from"./chunk-3sgya0kt.js";import{E}from"./chunk-sqsdnyej.js";import{homedir as i}from"os";import{join as o}from"path";function KSa(){if(E()==="windows"&&r.APPDATA)return o(r.APPDATA,"gcloud");return o(i(),".config","gcloud")}function J3r(){return r.CLOUDSDK_CONFIG||KSa()}
export{KSa,J3r};

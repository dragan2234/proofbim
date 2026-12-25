// Replaces the copies of Barretenberg that bb.js would otherwise embed as base64.
// The worker loads the file from this site, checks its hash and sets the address here.
export let url
export {url as default}
export const setWasm=x=>{url=x}

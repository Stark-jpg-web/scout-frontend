export function requireAccount(feature) {
  window.dispatchEvent(new CustomEvent('scout-require-account', { detail: feature }))
}

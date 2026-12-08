/*
 * Ep 9: the two non-secret settings of the four Admin UI actions, compiled into the bundle at build time.
 *
 * Why not inputs: with `require-adobe-auth: true` Adobe documents that `final: true` has no effect; a caller's request params
 * do override an action input (Stage, 2026-12-08: list-alerts at ep9-admin-ui-sdk-v2.1 answered 200 to ?ALLOWED_CLIENT_IDS=<own client_id>) (https://developer.adobe.com/app-builder/docs/guides/app_builder_guides/security/,
 * "Known issue 1"). An allowlist or Commerce URL read from params could then be replaced by the caller. A value built
 * into the bundle cannot be reached from a request.
 *
 * Where the values come from: `aio app build` / `aio app deploy` load `.env` into process.env, and the closest
 * `webpack-config.cjs` (./webpack-config.cjs) replaces the free identifiers `__ALLOWED_CLIENT_IDS__` and
 * `__COMMERCE_BASE_URL__` with the `.env` strings (DefinePlugin). Nothing is written to disk, so nothing reaches git.
 * Only non-secrets go here: anything in the bundle can be read by whoever can read the deployed action code.
 * COMMERCE_TOKEN stays an action input (encrypted by Runtime); if a caller overrides it, it can only be sent to the
 * bundled Commerce host.
 *
 * Under jest there is no DefinePlugin, so the identifiers are undefined and both getters return ''. Tests set the
 * values the same way the bundler does: `global.__ALLOWED_CLIENT_IDS__ = 'client-a'` (see `bundle()` in test/helpers.js).
 * The getters read the identifier on every call, so a test can change it between calls.
 * Verified by a local `aio app build` (both values are in all four bundles). On Stage (2026-12-08) the deployed list-alerts
 * refused a request-supplied ALLOWED_CLIENT_IDS with 403.
 */

// The comma-separated allowlist as built, or '' when it was not defined at build time.
function allowedClientIds () {
  return typeof __ALLOWED_CLIENT_IDS__ !== 'undefined' ? String(__ALLOWED_CLIENT_IDS__) : ''
}

// The Commerce base URL as built, or '' when it was not defined at build time.
function commerceBaseUrl () {
  return typeof __COMMERCE_BASE_URL__ !== 'undefined' ? String(__COMMERCE_BASE_URL__) : ''
}

module.exports = { allowedClientIds, commerceBaseUrl }

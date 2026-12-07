/*
 * Webpack config for the four Admin UI actions (aio-lib-runtime uses the closest `*webpack-config.{js,cjs}` walking
 * up from the action folder, so this one wins over the project root's for the actions in this folder tree).
 * It is the root config (ts-loader for TypeScript, same resolve rules) plus a DefinePlugin that builds two non-secret
 * values from `.env` into the bundle: see ./build-config.js for why they are not action inputs.
 * `.env` is already in process.env when `aio app build` runs this file. Missing values become '' (the actions then
 * fail closed: allowlist empty -> 500, Commerce base empty -> 500).
 * aio adds its own DefinePlugin and appends to `plugins`, so both plugins apply.
 * The DefinePlugin comes from the compiler that runs it (`compiler.webpack`), not from require("webpack"): aio-cli
 * compiles with its own webpack copy, and a plugin from the project's copy fails there ("path.range is not a function").
 * App Builder requires this file to use CommonJS.
 * See: https://developer.adobe.com/app-builder/docs/guides/app_builder_guides/configuration/webpack-configuration
 */
"use strict";

module.exports = {
  module: {
    rules: [
      {
        exclude: /node_modules/,
        test: /\.[cm]?tsx?$/,
        use: {
          loader: "ts-loader",
          options: {
            compilerOptions: {
              noEmit: false,
            },
          },
        },
      },
    ],
  },
  plugins: [
    {
      apply(compiler) {
        new compiler.webpack.DefinePlugin({
          __ALLOWED_CLIENT_IDS__: JSON.stringify(process.env.ALLOWED_CLIENT_IDS || ""),
          __COMMERCE_BASE_URL__: JSON.stringify(process.env.COMMERCE_BASE_URL || ""),
        }).apply(compiler);
      },
    },
  ],
  resolve: {
    extensionAlias: {
      ".cjs": [".cjs", ".cts"],
      ".js": [".js", ".ts"],
      ".mjs": [".mjs", ".mts"],
    },
    extensions: [".ts", ".tsx", ".mts", ".cts"],
  },
};

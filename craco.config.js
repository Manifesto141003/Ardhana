// craco.config.js
const path = require("path");
require("dotenv").config();

/**
 * ===============================
 * Environment flags
 * ===============================
 */
const config = {
  disableHotReload: process.env.DISABLE_HOT_RELOAD === "true",
  enableVisualEdits: process.env.REACT_APP_ENABLE_VISUAL_EDITS === "true",
  enableHealthCheck: process.env.ENABLE_HEALTH_CHECK === "true",
};

/**
 * ===============================
 * Optional modules (lazy loaded)
 * ===============================
 */
let babelMetadataPlugin;
let setupDevServer;

if (config.enableVisualEdits) {
  babelMetadataPlugin = require("./plugins/visual-edits/babel-metadata-plugin");
  setupDevServer = require("./plugins/visual-edits/dev-server-setup");
}

let WebpackHealthPlugin;
let setupHealthEndpoints;
let healthPluginInstance;

if (config.enableHealthCheck) {
  WebpackHealthPlugin = require("./plugins/health-check/webpack-health-plugin");
  setupHealthEndpoints = require("./plugins/health-check/health-endpoints");
  healthPluginInstance = new WebpackHealthPlugin();
}

/**
 * ===============================
 * CRACO CONFIG
 * ===============================
 */
const cracoConfig = {
  /**
   * --------------------------------
   * TailwindCSS (WAJIB)
   * --------------------------------
   */
  style: {
    postcss: {
      plugins: [
        require("tailwindcss"),
        require("autoprefixer"),
      ],
    },
  },

  /**
   * --------------------------------
   * Webpack config
   * --------------------------------
   */
  webpack: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },

    configure: (webpackConfig) => {
      /**
       * Disable HMR completely (optional)
       */
      if (config.disableHotReload) {
        webpackConfig.plugins = webpackConfig.plugins.filter(
          (plugin) => plugin.constructor.name !== "HotModuleReplacementPlugin"
        );

        webpackConfig.watch = false;
        webpackConfig.watchOptions = {
          ignored: /.*/,
        };
      } else {
        webpackConfig.watchOptions = {
          ...webpackConfig.watchOptions,
          ignored: [
            "**/node_modules/**",
            "**/.git/**",
            "**/build/**",
            "**/dist/**",
            "**/coverage/**",
            "**/public/**",
          ],
        };
      }

      /**
       * Health check plugin
       */
      if (config.enableHealthCheck && healthPluginInstance) {
        webpackConfig.plugins.push(healthPluginInstance);
      }

      return webpackConfig;
    },
  },

  /**
   * --------------------------------
   * Babel plugins (optional)
   * --------------------------------
   */
  babel: config.enableVisualEdits
    ? {
        plugins: [babelMetadataPlugin],
      }
    : undefined,

  /**
   * --------------------------------
   * Dev server extensions
   * --------------------------------
   */
  devServer:
    config.enableVisualEdits || config.enableHealthCheck
      ? (devServerConfig) => {
          if (config.enableVisualEdits && setupDevServer) {
            devServerConfig = setupDevServer(devServerConfig);
          }

          if (
            config.enableHealthCheck &&
            setupHealthEndpoints &&
            healthPluginInstance
          ) {
            const originalSetupMiddlewares =
              devServerConfig.setupMiddlewares;

            devServerConfig.setupMiddlewares = (middlewares, devServer) => {
              if (originalSetupMiddlewares) {
                middlewares = originalSetupMiddlewares(
                  middlewares,
                  devServer
                );
              }

              setupHealthEndpoints(devServer, healthPluginInstance);
              return middlewares;
            };
          }

          return devServerConfig;
        }
      : undefined,
};

module.exports = cracoConfig;

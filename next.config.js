const { withSentryConfig } = require("@sentry/nextjs");

const nextConfig = {
  experimental: {
    serverActions: {
      bodySizeLimit: "2mb",
    },
  },
  reactStrictMode: true,
};

module.exports = withSentryConfig(nextConfig, { silent: true }, { silent: true });

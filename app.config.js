// Expo merges app.json into the dynamic config passed as "config".
// Keep /Fluixx for GitHub Pages; Cloudflare Workers serve from the domain root.
module.exports = ({ config }) => {
  const experiments = { ...(config.experiments ?? {}) };
  if (process.env.FLUIXX_CLOUDFLARE === "1") {
    delete experiments.baseUrl;
  }
  return {
    ...config,
    experiments,
  };
};

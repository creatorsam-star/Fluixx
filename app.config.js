// Keep GitHub Pages on its existing /Fluixx base path, but serve Cloudflare
// Workers from the domain root.
const expo = require("./app.json").expo;

module.exports = {
  expo: {
    ...expo,
    experiments: {
      ...expo.experiments,
      ...(process.env.FLUIXX_CLOUDFLARE === "1" ? {} : {}),
    },
  },
};

if (process.env.FLUIXX_CLOUDFLARE === "1") {
  delete module.exports.expo.experiments.baseUrl;
}

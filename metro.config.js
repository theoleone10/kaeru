// Learn more https://docs.expo.dev/guides/customizing-metro
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// expo-sqlite on web (browser preview only) needs its .wasm file and
// cross-origin isolation headers for SharedArrayBuffer.
config.resolver.assetExts.push('wasm');
// The press-and-hold word list (assets/dictionary/words.json.gz), read at run time.
config.resolver.assetExts.push('gz');
// The sentence-grader training pipeline is offline tooling, never bundled.
config.resolver.blockList = [...config.resolver.blockList, /[\\/]ml[\\/]sentence-grader[\\/]/];
config.server.enhanceMiddleware = (middleware) => (req, res, next) => {
  res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  middleware(req, res, next);
};

module.exports = config;

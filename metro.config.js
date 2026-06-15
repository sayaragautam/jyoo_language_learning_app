const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require('nativewind/metro');
 
const config = getDefaultConfig(__dirname)

const { assetExts, sourceExts } = config.resolver;
config.transformer.babelTransformerPath = require.resolve("react-native-svg-transformer/expo");
const mediaAssetExts = assetExts.filter((ext) => ext !== "svg");
config.resolver.assetExts = mediaAssetExts.includes("lottie")
  ? mediaAssetExts
  : [...mediaAssetExts, "lottie"];
config.resolver.sourceExts = sourceExts.includes("svg") ? sourceExts : [...sourceExts, "svg"];
 
module.exports = withNativeWind(config, { input: './app/globals.css' })

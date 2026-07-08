// Extends Expo's default Metro config so the teacher avatar's GLB model
// (assets/avatar/teacher.glb) resolves as a bundled asset — glb isn't in
// Expo's default assetExts.
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.resolver.assetExts.push('glb');

module.exports = config;

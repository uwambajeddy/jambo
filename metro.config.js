// @ts-check
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Content packs (.db) are bundled as assets and copied into place at first launch (PACK-001).
config.resolver.assetExts.push('db');

module.exports = config;

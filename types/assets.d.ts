/** Metro resolves .glb via metro.config.js assetExts; require() yields an
 * asset module id that expo-asset (via R3F native's loader polyfill) turns
 * into a local uri. */
declare module '*.glb' {
  const assetId: number;
  export default assetId;
}

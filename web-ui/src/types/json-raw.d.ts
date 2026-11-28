// TC39 "JSON.parse source text access" (Chrome 114+, Firefox 135+, Safari 18.4+, Node 21+).
// Declared optional because older browsers lack it; callers must feature-detect.
interface JSON {
  rawJSON?: (text: string) => object;
  isRawJSON?: (value: unknown) => boolean;
}

// Meta's configuration for Pixel 1120983200688486 identifies one managed
// OpenBridge gateway and its fallback. Keep exact origins; never trust a
// runtime configuration change to expand CSP automatically.
export const META_GATEWAY_ORIGINS=Object.freeze([
  'https://c0-6fa785b9720f4f63a070b585fe6b7723.ecs.us-east-2.on.aws',
  'https://cvw425zxroht.cloud.run',
]);

// This policy belongs only to the clean, consent-gated Pixel iframe.
// The sales page, checkout, APIs and protected documents keep their own CSP.
export const META_PIXEL_CSP="default-src 'none'; script-src 'self' https://connect.facebook.net; img-src https://www.facebook.com; connect-src 'self' https://connect.facebook.net https://www.facebook.com "+META_GATEWAY_ORIGINS.join(' ')+"; frame-ancestors 'self'; base-uri 'none'; form-action 'none'; object-src 'none'";

import type {NextConfig} from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  output: "standalone",
  // inlineCss: ~20 KB of CSS inlined so first paint needs no extra round trip. serverMinification off:
  // the minified server bundle breaks prerendering with Privy in the tree (works unminified).
  experimental: {inlineCss: true, serverMinification: false},
  poweredByHeader: false,
  images: {formats: ["image/avif", "image/webp"]},
  async redirects() {
    return [{source: "/:path*", has: [{type: "host", value: "www.nuntio.finance"}], destination: "https://nuntio.finance/:path*", permanent: true}];
  },
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        {key: "X-Content-Type-Options", value: "nosniff"},
        {key: "Referrer-Policy", value: "strict-origin-when-cross-origin"},
        {key: "X-Frame-Options", value: "DENY"},
        {key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains"},
      ],
    }];
  },
};

export default nextConfig;

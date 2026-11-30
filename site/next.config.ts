import type {NextConfig} from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  output: "standalone",
  poweredByHeader: false,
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

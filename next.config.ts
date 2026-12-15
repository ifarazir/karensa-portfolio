import type { NextConfig } from "next";
import createNextIntlPlugin from 'next-intl/plugin';
import { ACTION_BODY_LIMIT_MB } from './src/lib/portal/limits';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

const nextConfig: NextConfig = {
  // Self-contained server bundle for the Docker image (Dokploy).
  output: 'standalone',
  // The 1Password SDK loads a WebAssembly core from its own folder at run time.
  serverExternalPackages: ['@1password/sdk', '@1password/sdk-core'],
  outputFileTracingIncludes: { '/**': ['./node_modules/@1password/sdk-core/nodejs/core_bg.wasm'] },
  experimental: {
    // Portal forms upload attachments through server actions (default limit is 1 MB).
    // ActionForm checks the total file size against the same limit before submitting.
    serverActions: { bodySizeLimit: `${ACTION_BODY_LIMIT_MB}mb` },
  },
  // Serve the Persian home page at the bare domain instead of redirecting:
  // Google's OAuth brand check reads https://karensastudio.com/ itself and
  // must find the privacy policy link there. Canonical stays /fa.
  async rewrites() {
    return { beforeFiles: [{ source: '/', destination: '/fa' }], afterFiles: [], fallback: [] };
  },
  // Files in public/files are shared by direct link or QR code only; keep them
  // out of search results. A PDF has no <meta> tag, so this header is the only way.
  async headers() {
    return [
      {
        source: '/files/:path*',
        headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' }],
      },
    ];
  },
};

export default withNextIntl(nextConfig);

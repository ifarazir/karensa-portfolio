import type { NextConfig } from "next";
import createNextIntlPlugin from 'next-intl/plugin';
import { ACTION_BODY_LIMIT_MB } from './src/lib/portal/limits';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

const nextConfig: NextConfig = {
  // Self-contained server bundle for the Docker image (Dokploy).
  output: 'standalone',
  experimental: {
    // Portal forms upload attachments through server actions (default limit is 1 MB).
    // ActionForm checks the total file size against the same limit before submitting.
    serverActions: { bodySizeLimit: `${ACTION_BODY_LIMIT_MB}mb` },
  },
};

export default withNextIntl(nextConfig);

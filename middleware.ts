import createMiddleware from 'next-intl/middleware';
import { NextRequest, NextResponse } from 'next/server';
import { locales } from './src/i18n/request';

const intlMiddleware = createMiddleware({
  locales,
  defaultLocale: 'fa',
});

export default function middleware(request: NextRequest) {
  if (request.nextUrl.pathname === '/') {
    const url = request.nextUrl.clone();
    url.pathname = '/fa';
    return NextResponse.redirect(url, 308);
  }

  return intlMiddleware(request);
}
 
export const config = {
  // Match only internationalized pathnames
  matcher: ['/', '/(fa|en)/:path*']
};

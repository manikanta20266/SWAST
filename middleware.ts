import { withAuth } from 'next-auth/middleware';

export default withAuth({
  pages: { signIn: '/login' },
  callbacks: {
    authorized: ({ token, req }) => {
      const path = req.nextUrl.pathname;
      const role = token?.role as string | undefined;
      if (path.startsWith('/admin')) return role === 'ADMIN';
      if (path.startsWith('/college')) return role === 'FOCAL';
      if (path.startsWith('/district')) return role === 'DISTRICT';
      if (path.startsWith('/centre')) return role === 'CENTRE';
      return false;
    },
  },
});

export const config = {
  matcher: ['/college/:path*', '/district/:path*', '/centre/:path*', '/admin/:path*'],
};

import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";

export async function middleware(request) {
  const pathname = request.nextUrl.pathname;
  const isWorkRoute = pathname === "/dashboard/work" ||
    pathname.startsWith("/dashboard/work/") ||
    (pathname === "/dashboard/office" && request.nextUrl.searchParams.get("scope") === "work");
  if (isWorkRoute) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // If auth configuration is missing, fail closed on protected pages.
  const protectedPath = request.nextUrl.pathname.startsWith("/dashboard") ||
    request.nextUrl.pathname.startsWith("/mfa");
  if (!url || !key) {
    if (protectedPath) {
      const login = new URL("/login", request.url);
      login.searchParams.set("error", "configuration");
      return NextResponse.redirect(login);
    }
    return response;
  }

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() { return request.cookies.getAll(); },
      setAll(cookies) {
        cookies.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookies.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const { data: { user }, error } = await supabase.auth.getUser();
  if (protectedPath && (error || !user)) {
    const login = new URL("/login", request.url);
    login.searchParams.set("next", request.nextUrl.pathname + request.nextUrl.search);
    return response.cookies.getAll().reduce((redirect, cookie) => {
      redirect.cookies.set(cookie);
      return redirect;
    }, NextResponse.redirect(login));
  }

  if (request.nextUrl.pathname.startsWith("/mfa/verify") && !user) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  return response;
}

export const config = {
  matcher: ["/dashboard/:path*", "/mfa/:path*"],
};

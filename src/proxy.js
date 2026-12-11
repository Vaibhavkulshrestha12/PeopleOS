export { auth as proxy } from "./auth.js";

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api|signin|signout|styles\\.css|theme\\.js).*)"],
};

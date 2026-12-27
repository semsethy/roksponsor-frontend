/* #/signin, #/register, #/register/:role: the home page with the "Sign in or sign up" pop-up open (Google only). */
import home from "./home.js";
import { openSignIn } from "../ui/auth.js";

export default async function authPop(ctx) {
  const view = await home(ctx);
  const role = ctx.params.role === "sponsor" ? "sponsor" : ctx.params.role === "organizer" ? "organizer" : null;
  return {
    ...view, title: "Sign in",
    mount(root) {
      view.mount?.(root);
      openSignIn({ role });
    },
  };
}

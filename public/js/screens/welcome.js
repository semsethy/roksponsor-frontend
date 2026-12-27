/* #/welcome: someone signed in with Google for the first time. Google gives us their name and email, but not whether
   they organize events or sponsor them, so a pop-up over the home page asks that, and the organization's name, once. */
import home from "./home.js";
import { openOnboarding } from "../ui/auth.js";

export default async function welcome(ctx) {
  const view = await home({ ...ctx, session: null });
  return {
    ...view, title: "Tell us about you",
    mount(root) {
      view.mount?.(root);
      openOnboarding(ctx.session);
    },
  };
}

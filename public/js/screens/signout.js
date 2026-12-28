/* #/signout: the top bar's "Sign out" (design: TopBar's menu). Signs out, then goes home. */
import * as api from "../api/index.js";
export default async function signout({ go }) {
  await api.signOut().catch(() => {});
  go("#/");
  return null;
}

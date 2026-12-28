/* Shared by the four pages people see before they sign in (design: Visit-sponsors, Visit-sponsor, Visit-events,
   Visit-event). Their sign-up sheet is Google only; "Continue with Google" comes back to the same page. */
import * as api from "../api/index.js";
import { toast } from "../ui/overlay.js";

export const visitorGoogle = async (side) => {
  try {
    sessionStorage.setItem("rs.backTo", location.hash || "#/");
    if (side) sessionStorage.setItem("rs.signupRole", side === "org" ? "organizer" : side);
  } catch { /* private mode */ }
  try { await api.signInWithGoogle(); } catch (e) { toast(e.userMessage || "Couldn't open Google sign-in. Try again."); throw e; }
};
export const VISIT_LINKS = {
  "Colour-home-2B.dc.html": "#/", "Register-organizer.dc.html": "#/register/organizer", "Register-sponsor.dc.html": "#/register/sponsor",
  "Org-find.dc.html": "#/find", "Sp-find.dc.html": "#/find-events", "Visit-sponsors.dc.html": "#/find", "Visit-events.dc.html": "#/find-events",
};

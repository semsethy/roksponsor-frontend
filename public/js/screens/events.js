/* #/events (design: Org-events and Org-events-empty): the organizer's events, shown or private, and past sponsorships. */
import { signedIn } from "../dc/app.js";
import { orgEvents } from "../dc/data.js";

export default async function events({ session }) { return signedIn(session, "Org-events", orgEvents, { title: "My events" }); }

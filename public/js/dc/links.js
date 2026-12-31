/* js/dc/links.js: where a link to another design board goes in the app. Boards not listed go to the home page. */
import { linkBoards } from "./runtime.js";

linkBoards({
  "Colour-home-2B": "#/", "Colour-home-hero-b": "#/",
  "Visit-sponsors": "#/find", "Visit-sponsor": "#/find", "Visit-events": "#/find-events", "Visit-event": "#/find-events",
  "Visit-sponsors-signup": "#/signin", "Register-role": "#/register", "Register-organizer": "#/register/organizer", "Register-sponsor": "#/register/sponsor",
  "Main-sponsor": "#/signin",
  "Pricing": "#/pricing", "Help": "#/help",
  // signed in (the top bar and side menu)
  "Org-dashboard": "#/dashboard", "Org-dashboard-new": "#/dashboard", "Org-find": "#/find", "Org-events": "#/events", "Org-events-empty": "#/events",
  "Org-requests": "#/requests", "Org-requests-empty": "#/requests", "Org-credits": "#/credits", "Org-credits-new": "#/credits", "Org-profile": "#/profile", "Org-profile-new": "#/profile",
  "Sp-dashboard": "#/dashboard", "Sp-dashboard-new": "#/dashboard", "Sp-dashboard-live": "#/dashboard", "Sp-find": "#/find-events", "Sp-inbox": "#/inbox", "Sp-inbox-empty": "#/inbox",
  "Org-event-add": "#/events/new", "Org-event-check": "#/events",
  "Org-offers": "#/offers", "Org-deals": "#/agreed", "Sp-offers": "#/offers", "Sp-deals": "#/deals", "Sp-plan": "#/plan", "Sp-inbox-empty": "#/inbox",
  "Sp-listing": "#/my-listing", "Sp-company": "#/company", "Sp-plan-free": "#/plan", "Sp-company-new": "#/company",
  // the top bar's links for an account with nothing in it yet (first-day versions of the same pages)
  "Sp-offers-empty": "#/offers", "Sp-deals-empty": "#/deals", "Sp-start-named": "#/my-listing",
  "Org-offers-empty": "#/offers", "Org-deals-empty": "#/agreed",
});

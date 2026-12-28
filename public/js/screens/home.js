/* #/ : the home page (design: Colour-home-2B, "Home page, version 1: sponsors around the event", with its phone
   layout). The design's own board runs here (js/dc/runtime.js): orbit of sponsors, the four-step story that plays by
   itself, the score example and the questions. Version 2 (Colour-home-hero-b) is at #/home-b. */
import { boardScreen } from "../dc/runtime.js";
import "../dc/links.js";

export default async function home({ params }) {
  const v2 = params?.v === "b";
  return boardScreen(v2 ? "Colour-home-hero-b" : "Colour-home-2B", {}, { title: "" });
}

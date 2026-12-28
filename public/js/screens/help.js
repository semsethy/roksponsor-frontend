/* #/help (design: Help) */
import { boardScreen } from "../dc/runtime.js";
import "../dc/links.js";

export default async function help() { return boardScreen("Help", {}, { title: "Help" }); }

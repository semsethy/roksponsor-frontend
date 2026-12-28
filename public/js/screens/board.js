/* #/board/:name : shows one design board with its own sample data (for checking the design inside the app) */
import { boardScreen } from "../dc/runtime.js";
import "../dc/links.js";
export default async function board({ params, query }) {
  const props = Object.fromEntries(query.entries());
  return boardScreen(params.name, props, { title: params.name });
}

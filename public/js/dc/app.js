/* js/dc/app.js: the design boards, signed in. Loads the person's data once per screen, gives the top bar and side
   menu (TopBar) the real names and numbers, and mounts a board with its adapter's props (js/dc/data.js). */
import { boardScreen, useLogic } from "./runtime.js";
import { load, topProps } from "./data.js";
import "./links.js";

let TOP = {};
export const hasTop = () => Object.keys(TOP).length > 0;   // the top bar already has this person's names
useLogic("TopBar", (Base) => class extends Base {
  renderVals() { if (this.props.role !== "visitor") this.props = { ...this.props, ...TOP }; return super.renderVals(); }
});

/* a signed-in screen from a board: adapter(d) returns the board's props */
export async function signedIn(session, board, adapter, { title = "", extra = {} } = {}) {
  const d = await load(session);
  TOP = topProps(d);
  const props = adapter ? await adapter(d) : {};
  if (!session.org?.demo) props.$words = [...(props.$words || []), ["Sample data for a prototype. The brands named here are examples, not RokSponsor partners.", ""]];   // the note is true of demo data only
  return boardScreen(board, { ...extra, ...props }, { title });
}

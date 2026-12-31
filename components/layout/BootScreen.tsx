/* The first screen while RokSponsor starts (design A2, "Draw and fill"). Styles are in app/globals.css (.boot). */
const PLANE = "M3 11 22 2l-9 19-2-8z";
export function BootScreen() {
  return (
    <div className="boot" role="status" aria-label="Loading RokSponsor">
      <div className="boot-in">
        <div className="boot-mark" aria-hidden="true">
          <span className="boot-glow" />
          <span className="boot-tile">
            <svg width="54" height="54" viewBox="0.5 -0.5 24 24" fill="none" stroke="#0B7A4C" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path className="boot-plane" d={PLANE} /></svg>
          </span>
          <span className="boot-fill">
            <svg width="54" height="54" viewBox="0.5 -0.5 24 24" fill="none" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d={PLANE} /></svg>
          </span>
        </div>
        <div className="boot-words">
          <span className="boot-name">RokSponsor</span>
          <span className="boot-line" aria-hidden="true"><i /></span>
          <span className="boot-say">Getting everything ready for you</span>
        </div>
      </div>
    </div>
  );
}

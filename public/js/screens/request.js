/* #/requests/:id (organizer) and #/inbox/:id (sponsor): one request, in the design's page for where it stands.
   Organizer: waiting (sent, reminded, 2 days left), opened, back after 14 days, not a fit, the offer while talking
   and once agreed (Org-talking), the report form, done. Sponsor: the offer (Sp-talking) and checking the report.
   The sponsor's first look at a new request is still the earlier page (it holds the AI screening).
   The boards' sample names and dates are swapped for this request's ($words), and their buttons call the backend ($act). */
import * as api from "../api/index.js";
import { signedIn } from "../dc/app.js";
import { talkCase, talkView, linesTo, dm, usd, longDate, localDay, days, ago, reportDue, logoOf, picOf, reviewData } from "../dc/data.js";
import { REOPEN_DAYS } from "../config.js";
import { openProposal } from "../lib/open-proposal.js";
import { toast } from "../ui/overlay.js";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const long = (t) => { const d = new Date(t); return isNaN(d) ? "" : `${d.getDate()} ${MONTHS[d.getMonth()]}`; };
const list = (a) => (a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]);

export default async function request(ctx) {
  const { session, params, go } = ctx, sponsor = session.user.role === "sponsor";
  const r = await api.getRequest(params.id);
  if (!r) return (await import(sponsor ? "./sp-request.js" : "./org-request.js")).default(ctx);
  const talked = r.history.some((h) => h.to === "talking");
  const fail = (e) => { toast(e.userMessage || e.message || "That didn't work. Try again."); return false; };
  const SP = r.sponsor?.name || "the sponsor", SPs = r.sponsor?.short || SP, ORG = r.organizer?.name || "the organizer", EV = r.event?.name || "your event";
  const at = (to) => (to === "not_a_fit" ? [...r.history].reverse() : r.history).find((h) => h.to === to)?.at, today = dm(Date.now());
  const asks = list((r.items || []).map((i) => i.label)) || "what you asked for", back = list((r.returns || []).map((i) => i.label)) || "a report after the event";
  const when = [longDate(r.event || {}), r.event?.city].filter(Boolean).join(", ");
  const total = `${usd(r.total)} in total`, note = r.note ? `“${r.note}”` : "You wrote no words with it.";
  const file = r.event?.proposal?.name || r.files?.[0]?.name || "No file attached", fileD = r.event?.proposal || r.files?.length ? "Your proposal" : "You can add one to your event";
  const wallet = sponsor ? null : await api.getWallet().catch(() => null), left = wallet ? Math.floor((wallet.fc || 0) / 10) : 0;
  const askHref = `@#/ask/${r.listingId}?event=${r.eventId}.dc.html`;
  const sent = r.createdAt, backAt = sent + 14 * 864e5, remindAt = sent + 5 * 864e5;
  const what = [["Mekong Youth Hack 2027", EV], ["Mekong Youth Hack 2026", EV], ["Youth Digital Skills Bootcamp", EV], ["Mekong-Youth-Hack-2027.pdf", file], ["Mekong-Youth-Hack-2026-report.pdf", "Your report"],
    ["Youth-Digital-Skills-Bootcamp.pdf", file], ["Your proposal, 2.4 MB", fileD], ["Your proposal, 1.8 MB", fileD], ["13 and 14 February, Phnom Penh", when], ["27 February to 7 March", when]];
  const board = (name, extra) => signedIn(session, name, () => ({ ...extra }), { title: EV });

  const hist = (to) => dm(at(to) || r.createdAt);
  const ini2 = (t) => String(t || "").split(/\s+/).map((w) => w[0]).filter(Boolean).slice(0, 2).join("").toUpperCase();
  const steps = [["16 Dec", hist("sent")], ["20 Dec", hist("opened")], ["27 Dec", hist("agreed")], ["18 Dec", hist("sent")], ["21 Dec", hist("opened")], ["28 Dec", hist("agreed")]];
  if (r.status === "cancelled") {                                  // design: Sp-cancelled (the organizer sees the same page)
    const ch = r.change || {}, them = sponsor ? ORG : "You", gave = `${asks}, ${usd(r.total)}`;
    return board("Sp-cancelled", { $texts: { "Sp-find.dc.html": sponsor ? "#/find-events" : "#/find", "Sp-inbox.dc.html": sponsor ? "#/inbox" : "#/requests" },
      $words: [...steps, ["Indie Sound Night Vol. 7", EV], ["With Sound Lab KH", `With ${sponsor ? ORG : SP}`], ["SL", ini2(sponsor ? ORG : SP)],
        ["Sat 23 Jan 2027, Phnom Penh, 600 guests", [when, r.event?.guests ? `${Number(r.event.guests).toLocaleString("en-US")} guests` : ""].filter(Boolean).join(", ")],
        ["You were giving", sponsor ? "You were giving" : `${SPs} was giving`], ["900 ride codes and a pick-up zone, $1,800", gave],
        ["Sound Lab KH cancelled the event", ch.kind === "moved" ? `${sponsor ? "You" : SP} couldn't do the new date` : `${them} cancelled the event`],
        ["They wrote: “The venue lost its permit, so we have to cancel.” Nothing is left for you to do.", (ch.words ? `${sponsor ? "They" : "You"} wrote: “${ch.words}” ` : "") + "Nothing is left for you to do."],
        ["$1,800 is back in your budget.", sponsor ? `${usd(r.total)} is back in your budget.` : ""], ["If you already sent ride codes, switch them off in your own system.", sponsor ? "If you already sent anything, like codes, switch them off in your own system." : ""],
        ["Find another event", sponsor ? "Find another event" : "Find another sponsor"], ["Requests", sponsor ? "Requests" : "My requests"]] });
  }
  if (sponsor && r.change?.kind === "moved" && !r.change.answer && ["agreed", "talking"].includes(r.status)) {   // design: Sp-moved
    const ch = r.change, was = ch.was?.start ? new Date(ch.was.start) : null, now = new Date(ch.now.start), D = (d) => d ? `${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getDay()]} ${dm(d)}` : "no date";
    const who = r.organizer?.contact?.name?.split(" ")[0] || ORG;
    return board("Sp-moved", { $v: ch.answer === "yes" ? "yes" : ch.answer === "no" ? "no" : "ask", $G: (r.returns || []).map((x) => x.label),
      $act: async (ok) => { try { await api.answerNewDate(r.id, ok); return true; } catch (e) { return fail(e); } },
      $texts: { "Sp-inbox.dc.html": "#/inbox" },
      $words: [...steps, ["Angkor Sunrise Run 2027", EV], ["With Angkor Runners Club", `With ${ORG}`], ["AR", ini2(ORG)], ["800 ride codes and a pick-up zone with marshals", asks], ["$1,500 in total", `${usd(r.total)} in total`],
        ["Sat 13 Feb", D(was)], ["Sat 27 Feb 2027", `${D(now)} ${now.getFullYear()}`], ["Yes, 27 Feb works", `Yes, ${dm(now)} works`],
        ["Dara wrote: “The park is closed on the 13th, so we moved two weeks later. Everything else is the same.”", ch.words ? `${who} wrote: “${ch.words}”` : `${who} moved the event. Everything else is the same.`],
        ["Agreed for 27 February", `Agreed for ${long(now)}`], ["Dara is told. Send the codes by 20 February, and we remind you a week before.", `${who} is told. We remind you a week before the event.`],
        ["Dara is told. $1,500 is back in your budget, and nothing counts against either of you.", `${who} is told. ${usd(r.total)} is back in your budget, and nothing counts against either of you.`]] });
  }

  if (sponsor) {
    if (r.status === "done" && r.report) {
      const rep = r.report, guests = rep.guests ?? r.event?.guests;
      return board("Sp-report", {
        $done: !!rep.confirmedAt,
        $rep: { guests: guests ? Number(guests).toLocaleString("en-US") : "–", expected: r.event?.guests ? `${Number(r.event.guests).toLocaleString("en-US")} expected` : "",
          count: rep.count?.value ? [rep.count.label, String(rep.count.value)] : null,
          items: (rep.proofs || []).map((p) => ({ t: p.label, d: p.path || p.preview ? "Photo added" : "", img: p.url || (p.path ? api.fileUrl?.(p.path) : "") || "", link: p.link || "" })) },
        $act: async (what2, body) => { try { if (what2 === "confirm") await api.confirmReport(r.id); else await api.askMoreInReport(r.id, body.text); return true; } catch (e) { return fail(e); } },
        $words: [...what, ["Siem Reap Book Weekend", EV], ["Angkor Readers", ORG], ["AR", (ORG.match(/\b\w/g) || []).slice(0, 2).join("")], ["3 Dec", dm(sent)], ["4 Dec", dm(at("opened"))], ["6 Dec", dm(at("talking"))], ["20 Dec", dm(r.agreed?.at || at("agreed"))],
          ["Answer by 1 February.", `Answer by ${long((rep.sentAt || r.updatedAt) + 7 * 864e5)}.`], ["Could you add a photo of our logo on the programme?", "Could you add what is missing?"]],
      });
    }
    if (!talked && ["sent", "opened", "not_a_fit"].includes(r.status)) {
      const rr = r.status === "sent" ? await api.markOpened(r.id).catch(() => r) : r;
      const inbox = await api.listMyRequests().catch(() => []), next = inbox.find((q) => q.id !== r.id && ["sent", "opened"].includes(q.status));
      return signedIn(session, "Sp-review", (d) => { const $v = reviewData(rr, d, next);
        $v.files = $v.files.map((f) => (f.d === "Proposal" ? { ...f, open: (e) => { e.preventDefault(); openProposal(r.eventId); } } : f));
        const said = r.status === "not_a_fit" ? at("not_a_fit") || r.updatedAt : Date.now(), until = said + REOPEN_DAYS * 864e5, starts = r.event?.start;
        $v.undoT = Date.now() < until && !(starts && starts <= localDay()) ? `You can undo this until ${dm(starts ? Math.min(until, new Date(starts) - 864e5) : until)}. ${$v.who} is told if you do.` : "";
        const O = r.organizer || {}, C = O.contact || {}, by = dm(r.createdAt + 14 * 864e5);
        return { $v, view: r.status === "not_a_fit" ? "closed" : "decide",
          $act: async (w, body = {}) => { try {
            if (w === "talk") await api.startTalk(r.id, $v.firstMessage);
            else if (w === "decline") await api.declineRequest(r.id, body.text || body.reason);
            else if (w === "yes") await api.sayYes(r.id);
            else if (w === "reopen") await api.reopenRequest(r.id);
            else if (w === "change") ctx.rerender();                              // now you're talking, this address shows the offer
            else if (w === "package") { const t = r.tiers.find((x) => x.id === body.id); await api.sendOffer(r.id, { items: t.items, returns: t.returns, words: `We’d like to go with your ${t.name} package.` }); toast(`${$v.who} gets your offer.`); ctx.rerender(); }
            return true; } catch (e) { return fail(e); } },
          $texts: { "Sp-review-limit.dc.html": next ? `@#/inbox/${next.id}.dc.html` : "@#/inbox.dc.html", "Sp-offer-write.dc.html": `@#/inbox/${r.id}.dc.html`,
            "mailto:dara@example.com": C.email ? "mailto:" + C.email : "#", "/_blob/f00589a413d192928ba6ee40755f0f88": "/_blob/" + (picOf(r.event) || logoOf(O)), "/_blob/9bb8bc160925289c36c51f823617f6e1": next ? "/_blob/" + (picOf(next.event) || logoOf(next.organizer)) : "" },
          $words: [["Angkor Sunrise Run 2027", r.event?.name || "This event"], ["Angkor Runners Club", O.name || "the organizer"], ["Dara Keo", C.name || O.name || ""], ["Race director, Angkor Runners Club", [C.role, O.name].filter(Boolean).join(", ")],
            ["Dara", $v.who], ["DK", (String(C.name || O.name || "").match(/\b\w/g) || []).slice(0, 2).join("").toUpperCase()], ["@dara_sample", (r.telegram || C.telegram) ? "@" + String(r.telegram || C.telegram).replace(/^@/, "") : "No Telegram"], ["012 000 000", r.phone || C.phone || "No phone"], ["Dara gets one email with your answer. If you stop here, we say you’re interested in 10 minutes.", `${$v.who} has your email, phone and Telegram now, and knows you’re interested.`], ["dara@example.com", C.email || "Email in your inbox"],
            ["Answer by 21 Dec, tomorrow", `Answer by ${by}`], ["Sunrise run", r.event?.type || "Event"], ["A 10 km run past the temples, starting at 5:30\u00a0am.", (() => { const t = String(r.event?.description || ""); if (t.length <= 160) return t; const c = t.slice(0, 160); return c.slice(0, c.lastIndexOf(" ")) + "…"; })()],
            ["1,200 runners", r.event?.guests ? `${Number(r.event.guests).toLocaleString("en-US")} guests` : "Guests not set"], ["950 last time", r.event?.lastTime ? `${r.event.lastTime} last time` : ""],
            ["Sat 13 Feb 2027", longDate(r.event || {})], ["55 days away", r.event?.start ? `${Math.max(0, days(r.event.start))} days away` : ""], ["Angkor Park", r.event?.venue || ""], ["Siem Reap", r.event?.city || ""],
            ["6 confirmed sponsorships", `${O.confirmed || 0} confirmed ${O.confirmed === 1 ? "sponsorship" : "sponsorships"}`],
            ["Hello Grab team. We’re a small running club in Siem Reap, and this is our biggest morning of the year. Last time some runners missed the start because they found no ride. Your drivers know that road well, so I thought of you first.", r.note || "They wrote no words with it."],
            ["800 ride codes and a pick-up zone, as Dara asked.", `${(r.items || []).map((i) => i.label).join(", ")}, as ${$v.who} asked.`], ["$1,500", usd(r.total)], ["$3,200", d.budget?.total ? usd(d.budget.left) : "your budget"],
            ["$1,700 free after it", d.budget?.total ? `${usd(Math.max(0, d.budget.left - r.total))} free after it` : ""], ["Next: 3 more to answer", "Next to answer"], ["Riverside Night Food Fair", next?.event?.name || ""],
            ["Answer by 22 Dec", next ? `Answer by ${dm(next.createdAt + 14 * 864e5)}` : ""], ["The run", r.event?.name || "The event"]] }; }, { title: r.event?.name || "Request" });
    }
  }
  if (talked && ["talking", "agreed", "not_a_fit", "withdrawn"].includes(r.status) && !(r.status === "agreed" && !sponsor && reportDue(r))) {
    const $act = async (what2, body = {}) => {
      try {
        if (what2 === "yes") return await api.sayYes(r.id);
        if (what2 === "stop") { await api.stopTalking(r.id, body.words); return true; }
        if (what2 === "event-changed") { await api.changeEvent(r.id, body); return true; }
        await api.sendOffer(r.id, { ...linesTo(r, body.lines), words: body.words, telegram: what2 === "telegram" }); return true;
      } catch (e) { return fail(e); }
    };
    const agreedOn = r.agreed?.at || r.updatedAt;
    return signedIn(session, sponsor ? "Sp-talking" : "Org-talking", (d) => ({ $case: talkCase(r, d), view: talkView(r, session.user.role), $act,
      $texts: { "Agreed today, 24 Dec. You both have it by email.": `Agreed on ${dm(agreedOn)}. You both have it by email.`, "Grab wants most": `${SPs} wants most`,
        "You can ask Grab again for your next event.": `You can ask ${SPs} again for your next event.`, "Grab sends the codes by {{due.a}}.": `${SPs} gives what you agreed before the event.`,
        "Grab says whether the new date works for them.": `${SPs} says whether the new date works for them.` } }), { title: EV });
  }
  if (sponsor) return (await import("./sp-request.js")).default(ctx);

  /* ---------- the organizer ---------- */
  const common = [...what, ["Books as prizes for 3 winning teams and 12 mentors", asks], ["300 iced coffees for Saturday night", asks], ["Notebooks for every team, and cash", asks], ["600 bottles of water and 2 cool boxes", asks],
    ["$300 in total", total], ["$500 in total", total], ["$2,300 in total", total], ["$180 in total", total],
    ["Logo on the backdrop, 1 announcement post", back], ["A coffee corner by the entrance, 2 announcement posts", back]];
  const withdraw = async () => { try { await api.withdrawRequest(r.id); return true; } catch (e) { return fail(e); } };
  const L = "/_blob/" + logoOf(r.sponsor), EP = "/_blob/" + (picOf(r.event) || logoOf(r.organizer));
  const $texts = { "Org-req-ask.dc.html": askHref, "/_blob/a4aa0d9d80336b289aacecfceae304a0": L, "/_blob/50098dbbbf2390accac635026b0377e2": L, "/_blob/f9048a79247893cd1a696b7446b1949c": L,
    "/_blob/a943e1d166a80794c8e8fffe69e19b60": L, "/_blob/4daa0c1e0a3805f8974569c7625ddcdb": EP, "Your report, 3.1 MB": "Sent with your report" };

  if (r.status === "sent" && (r.noReply || r.returnedAt)) {
    return board("Org-noreply", { $texts, $words: [...common, ["ABA Bank", SP], ["4 Dec", dm(sent)], ["9 Dec", dm(r.remindedAt || remindAt)], ["18 Dec", dm(r.returnedAt || backAt)],
      ["You have 2 requests left.", `You have ${left} ${left === 1 ? "request" : "requests"} left.`], ["Their listing closes in 55 days.", `Their listing is open for ${r.listing?.closes ?? 30} more days.`],
      ["“600 students, most with their first bank account. We’d love ABA to meet them.”", note], ["Logo on the backdrop", back]] });
  }
  if (r.status === "sent") {
    const leftDays = days(backAt), day = leftDays <= 2 ? "end" : r.remindedAt ? "reminded" : "sent";
    return board("Org-waiting", { day, zero: left === 0, $texts, $act: (w) => (w === "withdraw" ? withdraw() : Promise.resolve(false)),
      $words: [...common, ["Monument Books", SP], ["19 Dec", dm(sent)], ["Today, 20 Dec", `Today, ${today}`], ["Today, 27 Dec", `Today, ${today}`], ["Today, 31 Dec", `Today, ${today}`],
        ["usually by 23 December", `usually within ${r.sponsor?.replyDays || 4} days`], ["24 Dec", dm(r.remindedAt || remindAt)], ["2 Jan", dm(backAt)], ["24 December", long(r.remindedAt || remindAt)], ["2 January", long(backAt)],
        ["2 days left", `${Math.max(0, leftDays)} ${leftDays === 1 ? "day" : "days"} left`], ["You get 1 back", r.paidFc ? "You get 1 back" : "Nothing to give back"], ["Then you have 3.", `Then you have ${left + (r.paidFc ? 1 : 0)}.`],
        ["You can use it for Grab.", "You can use it for another sponsor."], ["Withdraw, and get 1 back", r.paidFc ? "Withdraw, and get 1 back" : "Withdraw"]] });
  }
  if (r.status === "opened") {
    const op = at("opened") || r.updatedAt;
    return board("Org-waiting-opened", { $texts, $act: (w) => (w === "withdraw" ? withdraw() : Promise.resolve(false)),
      $words: [...common, ["Brown Coffee", SP], ["opened it 5 days ago", `opened it ${ago(op).toLowerCase()}`],
        ["They usually answer in 4 days, so they’re a day late. They haven’t said no.", `They usually answer in ${r.sponsor?.replyDays || 4} days. They haven’t said no.`],
        ["12 Dec", dm(sent)], ["15 Dec", dm(op)], ["Today, 20 Dec", `Today, ${today}`], ["23 Dec", dm(op + 7 * 864e5)], ["They already read it. You still have 2.", `They already read it. You still have ${left}.`],
        ["You have 2 left.", `You have ${left} left.`], ["20 Dec", today]] });
  }
  if (r.status === "not_a_fit") {
    const no = at("not_a_fit") || r.updatedAt;
    return board("Org-declined", { $texts, $words: [...common, ["Three Rivers Water", SP], ["Three Rivers", SPs], ["TR", (SP.match(/\b\w/g) || []).slice(0, 2).join("")],
      ["“Our water for February and March already goes to three runs. Ask us again for an event after March.”", r.decline?.text ? `“${r.decline.text}”` : "They didn’t write a reason."],
      ["2 December", long(no)], ["23 Nov", dm(sent)], ["25 Nov", dm(at("opened") || no)], ["2 Dec", dm(no)], ["You have 2 left.", `You have ${left} left.`],
      ["“Eight Saturdays of coding in the hot season. Cold water keeps everyone in the room.”", note], ["Logo on the backdrop", back]] });
  }
  const repWords = [...common, ["Smart Axiata", SP], ["Smart", SPs], ["Report due 21 Mar", `Report due ${dm(+new Date(r.event?.end || r.event?.start || Date.now()) + 14 * 864e5)}`],
    ["28 Nov", dm(sent)], ["30 Nov", dm(at("opened"))], ["10 Dec", dm(at("talking"))], ["17 Dec", dm(r.agreed?.at || at("agreed"))],
    ["Your event ended yesterday, 7 March.", `Your event ended on ${long(r.event?.end || r.event?.start)}.`], ["until 15 March", `until ${long(Date.now() + 7 * 864e5)}`],
    ["27 Feb to 7 Mar 2027", longDate(r.event || {})], ["120 data packs and $250 cash", `${asks}, ${usd(r.total)}`], ["Logo on the backdrop, an announcement post, a thank-you on stage", back], ["Undo", "See agreed and reports"]];
  const sendRep = async (rep) => { try { await api.sendReport(r.id, { ...rep, again: r.status === "done" }); return true; } catch (e) { return fail(e); } };
  const repOf = () => ({ sp: SPs, ev: EV, guests: String(r.report?.guests ?? r.event?.guests ?? ""), count: null,
    promises: (r.returns || []).map((x) => { const p = (r.report?.proofs || []).find((q) => q.label === x.label); return [x.label, p?.url || "", p?.link || ""]; }) });
  if (r.status === "agreed" || (r.status === "done" && r.report?.moreAsked && !r.report?.confirmedAt)) {
    return board("Org-report", { $rep: repOf(), $send: sendRep, $demo: r.demo, $texts,
      $words: r.report?.moreAsked ? [...repWords, ["Send your report", `${SPs} asked for more`]] : repWords,
      ...(r.report?.moreAsked ? { $texts: { ...$texts, [`Your event ended on ${long(r.event?.end || r.event?.start)}. Add the numbers and proof for each thing ${SPs} was promised.`]: `“${r.report.moreAsked.text}” Add it, then send the report again.` } } : {}) });
  }
  if (r.status === "done") {
    const rep = r.report || {}, ok = !!rep.confirmedAt;
    return board("Org-done", { again: true, $texts, $words: [...common, ["Done. Monument Books confirmed it", ok ? `Done. ${SP} confirmed it` : `Done. ${SP} has your report`],
      ["It counts as a confirmed sponsorship", ok ? "It counts as a confirmed sponsorship" : "Once they confirm it, it counts as a confirmed sponsorship"], ["Monument Books", SP],
      ["20 Jan", dm(sent)], ["21 Jan", dm(at("opened"))], ["24 Jan", dm(at("talking"))], ["2 Feb", dm(r.agreed?.at || at("agreed"))], ["14 Apr", dm(rep.confirmedAt || rep.sentAt)],
      ["They confirmed it", ok ? "They confirmed it" : "You sent the report"], ["Books as prizes for 3 winning teams, $250", `${asks}, ${usd(r.total)}`], ["Logo on the backdrop", back], ["1 announcement post", "Your report"],
      ["380", rep.guests ? Number(rep.guests).toLocaleString("en-US") : "–"], ["Uses 1 of your 2 requests.", `Uses 1 of your ${left} requests.`]] });
  }
  void go;
  return (await import("./org-request.js")).default(ctx);
}

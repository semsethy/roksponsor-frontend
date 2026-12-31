"use client";
/* Add an event (/events/new) and Refill your event (/events/[id]/refill): upload a proposal, or describe the event,
   and AI fills it in; or fill it in yourself. The result goes to the check page; nothing is saved yet. */
import { useState } from "react";
import { useRouter } from "next/navigation";
import * as ai from "@/lib/ai";
import { getPending, setPending } from "@/lib/pending";
import { Button, Card, Textarea, Icon, useOverlay } from "@/components/ui";
import { BackLink } from "@/components/ui/Detail";
import { Reading, useFilePick, proposalOf } from "@/components/ui/FilePick";

export function EventAdd({ id }: { id?: string }) {
  const router = useRouter();
  const pick = useFilePick();
  const { toast } = useOverlay();
  const [text, setText] = useState("");
  const [reading, setReading] = useState<null | { title: string; step?: any }>(null);
  const [failed, setFailed] = useState<null | { name: string; why: string }>(null);
  const back = id ? `/events/${id}/check` : "/events";

  const run = async (input: { file?: File; text?: string }, from: "file" | "words") => {
    const title = from === "words" ? "Reading what you wrote" : "Reading your proposal";
    setReading({ title });
    try {
      const { data } = await ai.fillEvent(input as any, { onStep: (step: any) => setReading({ title, step }) });
      if (data.status === "rejected") {
        if (input.file) setFailed({ name: input.file.name, why: data.reason || "There was no event to read in it." });
        else toast(data.reason || "AI couldn't find an event in that. Add a few more words.", { tone: "error" });
        return;
      }
      const read = { ...data, from, text: input.text || "", file: input.file ? proposalOf(input.file, data) : null };
      if (id) setPending("event-" + id, { ...getPending("event-" + id), ai: read }); else setPending("event", read);
      router.push(id ? back : "/events/new/check");
    } catch (e: any) { toast(e.userMessage || e.message || "AI couldn't read that. Try again.", { tone: "error" }); }
    finally { setReading(null); }
  };
  const upload = async () => { const f = await pick(); if (f) run({ file: f }, "file"); };

  return (
    <>
      {reading && <Reading title={reading.title} step={reading.step} />}
      <BackLink href={back}>{id ? "Back to your event" : "My events"}</BackLink>
      <h1 className="font-display text-[34px] font-semibold leading-[42px]">{id ? "Refill your event" : "Add an event"}</h1>
      <p className="mt-1 max-w-2xl text-muted">{id ? "AI replaces the answers it finds. The rest stays as it is, and nothing changes for sponsors until you press Save." : "You do this once per event. Every request you send reuses it."}</p>

      {failed && (
        <div role="alert" className="mt-6 flex items-start gap-3 rounded-card border border-warn-line bg-warn-tint p-4">
          <Icon name="alert" className="mt-0.5 text-warn" />
          <span><b className="block">We couldn't read {failed.name}</b>{/original|describe|yourself/i.test(failed.why) ? failed.why : `${failed.why} Upload the original PDF, PowerPoint or Word file, or describe your event below.`}</span>
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card className="flex flex-col items-start gap-4 p-6">
          <span className="grid size-12 place-items-center rounded-full bg-ai-tint text-ai"><Icon name="upload" size={22} /></span>
          <div><h2 className="font-display text-xl font-semibold">Upload your proposal</h2><p className="mt-1 text-muted">PDF, PowerPoint, Word or a photo. AI fills in the answers and shows the page each came from.</p></div>
          <Button size="lg" icon="upload" onClick={upload}>Choose a file</Button>
        </Card>
        <Card className="flex flex-col gap-4 p-6">
          <div><h2 className="font-display text-xl font-semibold">Or describe it</h2><p className="mt-1 text-muted">A few lines: what, when, where, how many guests, what you need. You can leave things out. We ask about them next.</p></div>
          <Textarea rows={5} value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. A 48-hour hackathon for 600 students in Phnom Penh on 13–14 February. We need rides home after midnight and coffee overnight." />
          <Button variant="secondary" size="lg" disabled={text.trim().length < 20} onClick={() => run({ text }, "words")}>Fill it in from my words</Button>
        </Card>
      </div>
      <p className="mt-6 text-muted">{id ? <>Or <a href={back} className="font-semibold text-brand underline">go back to the form</a>. Your answers are still there.</> : <>Or <a href="/events/new/check?from=hand" className="font-semibold text-brand underline">fill it in yourself</a>: 11 answers in 4 short parts.</>}</p>
    </>
  );
}

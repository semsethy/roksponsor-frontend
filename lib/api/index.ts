"use client";
/* lib/api/index.ts: the one data API every page uses. It runs in the browser: the backend (FastAPI, through /api)
   decides what each person may see and do. Call ready() once (the SessionProvider does) before anything else. */
import * as impl from "./http";

let started: Promise<void> | null = null;
export let config: Record<string, any> = {};
/* reads /api/config from the backend and signs back in from the saved session */
export function ready(): Promise<void> {
  if (!started) started = (async () => {
    const r = await fetch("/api/config", { cache: "no-store" });
    if (!r.ok) throw new Error("RokSponsor can't reach its server right now. Check your connection and reload the page.");
    config = await r.json();
    await impl.init(config);
  })().catch((e) => { started = null; throw e; });
  return started;
}

export const onChange = (...a: any[]) => (impl as any).onChange(...a);
export const authToken = (...a: any[]) => (impl as any).authToken(...a);
export const getSession = (...a: any[]) => (impl as any).getSession(...a);
export const signInDemo = (...a: any[]) => (impl as any).signInDemo(...a);
export const completeSignup = (...a: any[]) => (impl as any).completeSignup(...a);
export const signInWithGoogle = (...a: any[]) => (impl as any).signInWithGoogle(...a);
export const signOut = (...a: any[]) => (impl as any).signOut(...a);
export const resetDemo = (...a: any[]) => (impl as any).resetDemo(...a);
export const listDemoAccounts = (...a: any[]) => (impl as any).listDemoAccounts(...a);
export const getOrg = (...a: any[]) => (impl as any).getOrg(...a);
export const updateMyProfile = (...a: any[]) => (impl as any).updateMyProfile(...a);
export const updateMyOrg = (...a: any[]) => (impl as any).updateMyOrg(...a);
export const listMyEvents = (...a: any[]) => (impl as any).listMyEvents(...a);
export const getEvent = (...a: any[]) => (impl as any).getEvent(...a);
export const saveEvent = (...a: any[]) => (impl as any).saveEvent(...a);
export const getProposalLink = (...a: any[]) => (impl as any).getProposalLink(...a);
export const deleteEvent = (...a: any[]) => (impl as any).deleteEvent(...a);
export const listOpenEvents = (...a: any[]) => (impl as any).listOpenEvents(...a);
export const listPublishedListings = (...a: any[]) => (impl as any).listPublishedListings(...a);
export const getListing = (...a: any[]) => (impl as any).getListing(...a);
export const getMyListing = (...a: any[]) => (impl as any).getMyListing(...a);
export const saveMyListing = (...a: any[]) => (impl as any).saveMyListing(...a);
export const listMyRequests = (...a: any[]) => (impl as any).listMyRequests(...a);
export const getRequest = (...a: any[]) => (impl as any).getRequest(...a);
export const findRequestFor = (...a: any[]) => (impl as any).findRequestFor(...a);
export const getWallet = (...a: any[]) => (impl as any).getWallet(...a);
export const buyPack = (...a: any[]) => (impl as any).buyPack(...a);
export const getBilling = (...a: any[]) => (impl as any).getBilling(...a);
export const schedulePlan = (...a: any[]) => (impl as any).schedulePlan(...a);
export const getBudget = (...a: any[]) => (impl as any).getBudget(...a);
export const setBudget = (...a: any[]) => (impl as any).setBudget(...a);
export const getRequestDraft = (...a: any[]) => (impl as any).getRequestDraft(...a);
export const saveRequestDraft = (...a: any[]) => (impl as any).saveRequestDraft(...a);
export const listMyDrafts = (...a: any[]) => (impl as any).listMyDrafts(...a);
export const deleteDraft = (...a: any[]) => (impl as any).deleteDraft(...a);
export const sendRequest = (...a: any[]) => (impl as any).sendRequest(...a);
export const markOpened = (...a: any[]) => (impl as any).markOpened(...a);
export const startTalk = (...a: any[]) => (impl as any).startTalk(...a);
export const markAgreed = (...a: any[]) => (impl as any).markAgreed(...a);
export const undoAgreed = (...a: any[]) => (impl as any).undoAgreed(...a);
export const sendReport = (...a: any[]) => (impl as any).sendReport(...a);
export const declineRequest = (...a: any[]) => (impl as any).declineRequest(...a);
export const reopenRequest = (...a: any[]) => (impl as any).reopenRequest(...a);
export const withdrawRequest = (...a: any[]) => (impl as any).withdrawRequest(...a);
export const inviteOrganizer = (...a: any[]) => (impl as any).inviteOrganizer(...a);
export const listMyInvites = (...a: any[]) => (impl as any).listMyInvites(...a);
export const listNotifications = (...a: any[]) => (impl as any).listNotifications(...a);
export const markNotificationsRead = (...a: any[]) => (impl as any).markNotificationsRead(...a);
export const uploadFile = (...a: any[]) => (impl as any).uploadFile(...a);
export const listSuggestions = (...a: any[]) => (impl as any).listSuggestions(...a);
export const setSuggestionStatus = (...a: any[]) => (impl as any).setSuggestionStatus(...a);
export const listApprovals = (...a: any[]) => (impl as any).listApprovals(...a);
export const approveFollowUp = (...a: any[]) => (impl as any).approveFollowUp(...a);
export const dismissFollowUp = (...a: any[]) => (impl as any).dismissFollowUp(...a);
export const sendOffer = (...a: any[]) => (impl as any).sendOffer(...a);
export const sayYes = (...a: any[]) => (impl as any).sayYes(...a);
export const stopTalking = (...a: any[]) => (impl as any).stopTalking(...a);
export const confirmReport = (...a: any[]) => (impl as any).confirmReport(...a);
export const askMoreInReport = (...a: any[]) => (impl as any).askMoreInReport(...a);
export const createPayment = (...a: any[]) => (impl as any).createPayment(...a);
export const getPayment = (...a: any[]) => (impl as any).getPayment(...a);
export const testPayment = (...a: any[]) => (impl as any).testPayment(...a);
export const uninviteOrganizer = (...a: any[]) => (impl as any).uninviteOrganizer(...a);
export const inviteTeammate = (...a: any[]) => (impl as any).inviteTeammate(...a);
export const changeTeammate = (...a: any[]) => (impl as any).changeTeammate(...a);
export const answerInvite = (...a: any[]) => (impl as any).answerInvite(...a);
export const changeEvent = (...a: any[]) => (impl as any).changeEvent(...a);
export const answerNewDate = (...a: any[]) => (impl as any).answerNewDate(...a);

// team-layer: where the open chats are kept (this device), and which opened chat must not bring its
// own profile on screen, because it was picked from the open chats.
import { create } from "zustand";

import { closeChat, openChat, type OpenChat, readOpenChats } from "./openChats.logic";

const KEY = "elbo:open-chats:v1";

const load = () => {
  try {
    return readOpenChats(window.localStorage.getItem(KEY));
  } catch {
    return [];
  }
};

export const useOpenChats = create<{ readonly list: ReadonlyArray<OpenChat> }>(() => ({
  list: load(),
}));

function change(next: ReadonlyArray<OpenChat>) {
  if (next === useOpenChats.getState().list) return;
  useOpenChats.setState({ list: next });
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {}
}

export const noteChatOpened = (key: string, isGone: (key: string) => boolean) =>
  change(openChat(useOpenChats.getState().list, key, isGone));
export const closeOpenChat = (key: string) => change(closeChat(useOpenChats.getState().list, key));

let staysInProfile: string | null = null;
export const stayInProfileFor = (key: string) => {
  staysInProfile = key;
};
/** Whether this opened chat was picked from the open chats; asked once per opening. */
export function takeStaysInProfile(key: string | null): boolean {
  const stays = key !== null && staysInProfile === key;
  staysInProfile = null;
  return stays;
}

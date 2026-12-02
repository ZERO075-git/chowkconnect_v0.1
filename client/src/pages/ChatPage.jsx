import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Briefcase,
  CheckCheck,
  HardHat,
  MessageCircle,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Users,
} from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import { chatApi } from '../services/api';

const QUICK_REPLIES = [
  'Hello! Are you available for work tomorrow?',
  'Please share the exact site location & start time.',
  'What is your daily wage rate for this task?',
  'Confirmed! I am on my way to the site.',
  'Work completed for today. Ready for checkout.',
];

export const ChatPage = () => {
  const { user } = useAuth();
  const { lastEvent, connected } = useSocket();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [conversations, setConversations] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [selectedConvId, setSelectedConvId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [loadingList, setLoadingList] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [sending, setSending] = useState(false);
  const [showDirectory, setShowDirectory] = useState(false);

  const messagesEndRef = useRef(null);
  const queryHandledRef = useRef(false);
  const selectedConvIdRef = useRef(selectedConvId);
  selectedConvIdRef.current = selectedConvId;

  const loadConversationsAndContacts = useCallback(async () => {
    try {
      const [convRes, contactRes] = await Promise.all([
        chatApi.getConversations(),
        chatApi.getContacts({ role: roleFilter || undefined, search: searchTerm || undefined }),
      ]);
      const list = convRes.data.conversations || [];
      setConversations(list);
      setContacts(contactRes.data.contacts || []);
      if (!selectedConvIdRef.current && list.length > 0 && !searchParams.get('userId')) {
        setSelectedConvId(list[0]._id);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to load chat workspace.');
    } finally {
      setLoadingList(false);
    }
  }, [roleFilter, searchTerm, searchParams, toast]);

  useEffect(() => {
    loadConversationsAndContacts();
  }, [loadConversationsAndContacts]);

  // Handle deep-link ?userId=...&bookingId=...
  useEffect(() => {
    const targetUserId = searchParams.get('userId');
    const bookingId = searchParams.get('bookingId');
    if (!targetUserId || queryHandledRef.current) return;
    queryHandledRef.current = true;

    (async () => {
      try {
        const res = await chatApi.startConversation(targetUserId, bookingId || undefined);
        const conv = res.data.conversation;
        await loadConversationsAndContacts();
        if (conv?._id) setSelectedConvId(conv._id);
        setSearchParams({}, { replace: true });
      } catch (err) {
        toast.error(err.response?.data?.message || 'Could not start conversation.');
      }
    })();
  }, [searchParams, setSearchParams, loadConversationsAndContacts, toast]);

  const loadMessages = useCallback(async (convId) => {
    if (!convId) return;
    setLoadingMsgs(true);
    try {
      const res = await chatApi.getMessages(convId);
      setMessages(res.data.messages || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load messages.');
    } finally {
      setLoadingMsgs(false);
    }
  }, [toast]);

  useEffect(() => {
    if (selectedConvId) {
      loadMessages(selectedConvId);
    }
  }, [selectedConvId, loadMessages]);

  useEffect(() => {
    if (!lastEvent || lastEvent.name !== 'chat:message') return;
    const incomingConvId = lastEvent.payload?.conversationId || lastEvent.payload?.message?.conversation;
    loadConversationsAndContacts();
    if (incomingConvId && String(incomingConvId) === String(selectedConvId)) {
      loadMessages(selectedConvId);
    }
  }, [lastEvent, selectedConvId, loadConversationsAndContacts, loadMessages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const activeConversation = useMemo(
    () => conversations.find((c) => String(c._id) === String(selectedConvId)) || null,
    [conversations, selectedConvId]
  );

  const handleStartWithContact = async (contact) => {
    try {
      const res = await chatApi.startConversation(contact.id);
      const conv = res.data.conversation;
      setShowDirectory(false);
      await loadConversationsAndContacts();
      if (conv?._id) setSelectedConvId(conv._id);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not start chat.');
    }
  };

  const handleSend = async (textOverride, isQuickReply = false) => {
    const body = (textOverride ?? draft).trim();
    if (!body || !selectedConvId) return;
    setSending(true);
    try {
      const res = await chatApi.sendMessage(selectedConvId, body, isQuickReply);
      if (!textOverride) setDraft('');
      setMessages((prev) => [...prev, res.data.message]);
      loadConversationsAndContacts();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Message could not be sent.');
    } finally {
      setSending(false);
    }
  };

  const myUserId = String(user?._id || user?.id || '');

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="cc-pill">Direct Messenger</span>
          <h1 className="mt-2 font-display text-2xl font-extrabold text-[#141414] dark:text-white sm:text-3xl">
            Chat with Customers & Workers
          </h1>
          <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
            Coordinate work, discuss wages, or connect directly with fellow workers and hirers in real time.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ${
              connected
                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                : 'bg-neutral-200 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300'
            }`}
          >
            <span className={`h-2 w-2 rounded-full ${connected ? 'bg-emerald-500' : 'bg-neutral-400'}`} />
            {connected ? 'Live Socket Connected' : 'Connecting...'}
          </span>
          <button
            type="button"
            onClick={() => setShowDirectory((v) => !v)}
            className="cc-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-sm"
          >
            <UserPlus className="h-4 w-4" />
            {showDirectory ? 'Back to Chats' : 'New Chat / Directory'}
          </button>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
        {/* Left column: Conversations & Contact Directory */}
        <aside className="cc-card flex h-[620px] flex-col overflow-hidden p-4">
          <div className="flex items-center justify-between gap-2 border-b border-neutral-200 pb-3 dark:border-neutral-800">
            <h2 className="flex items-center gap-2 font-display text-sm font-bold text-[#141414] dark:text-white">
              {showDirectory ? <Users className="h-4 w-4 text-[#CA8A04]" /> : <MessageCircle className="h-4 w-4 text-[#CA8A04]" />}
              {showDirectory ? 'People Directory' : `Conversations (${conversations.length})`}
            </h2>
            <button
              type="button"
              onClick={() => setShowDirectory((v) => !v)}
              className="text-xs font-bold text-[#CA8A04] hover:underline dark:text-[#FFCA20]"
            >
              {showDirectory ? 'View Inbox' : 'Find People'}
            </button>
          </div>

          {showDirectory ? (
            <div className="mt-3 flex flex-1 flex-col overflow-hidden">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-neutral-400" />
                <input
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search workers or customers..."
                  className="cc-input pl-9 text-sm"
                />
              </div>

              <div className="mt-2.5 flex gap-1.5">
                {[
                  { label: 'All', val: '' },
                  { label: 'Workers', val: 'worker' },
                  { label: 'Customers', val: 'hirer' },
                ].map((tab) => (
                  <button
                    key={tab.label}
                    type="button"
                    onClick={() => setRoleFilter(tab.val)}
                    className={`flex-1 rounded-full px-2.5 py-1.5 text-xs font-bold transition ${
                      roleFilter === tab.val
                        ? 'bg-[#FFCA20] text-[#141414]'
                        : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200 dark:bg-neutral-800 dark:text-neutral-300'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="mt-3 flex-1 space-y-2 overflow-y-auto pr-1">
                {contacts.length === 0 ? (
                  <p className="py-8 text-center text-xs text-neutral-500">
                    No matching workers or customers found.
                  </p>
                ) : (
                  contacts.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => handleStartWithContact(c)}
                      className="flex w-full items-center gap-3 rounded-2xl border border-neutral-200 bg-white p-3 text-left transition hover:border-[#FFCA20] hover:bg-[#FFFBEB] dark:border-neutral-800 dark:bg-neutral-900 dark:hover:bg-neutral-800"
                    >
                      {c.avatarUrl ? (
                        <img
                          src={c.avatarUrl}
                          alt={c.name}
                          className="h-10 w-10 rounded-full object-cover ring-2 ring-[#FFCA20]/50"
                        />
                      ) : (
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FFCA20] font-display text-sm font-extrabold text-[#141414]">
                          {c.name?.charAt(0)?.toUpperCase() || 'U'}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-sm font-bold text-[#141414] dark:text-white">
                            {c.name}
                          </span>
                          {c.isVerified && <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-500" />}
                        </div>
                        <p className="truncate text-xs text-neutral-500 dark:text-neutral-400">
                          {c.role === 'worker' ? (
                            <span className="inline-flex items-center gap-1">
                              <HardHat className="h-3 w-3 text-[#CA8A04]" />
                              {c.headline || (c.skills?.length ? c.skills.join(', ') : 'Skilled Worker')}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1">
                              <Briefcase className="h-3 w-3 text-sky-600" />
                              Customer / Hirer
                            </span>
                          )}
                        </p>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          ) : (
            <div className="mt-3 flex-1 space-y-2 overflow-y-auto pr-1">
              {loadingList ? (
                <p className="py-8 text-center text-sm text-neutral-500">Loading conversations...</p>
              ) : conversations.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-neutral-300 p-6 text-center dark:border-neutral-700">
                  <MessageCircle className="mx-auto h-8 w-8 text-[#CA8A04]" />
                  <p className="mt-2 text-sm font-semibold text-[#141414] dark:text-white">
                    No conversations yet
                  </p>
                  <p className="mt-1 text-xs text-neutral-500">
                    Browse the People Directory to message customers or other workers.
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowDirectory(true)}
                    className="cc-btn-primary mt-4 px-4 py-2 text-xs"
                  >
                    Open People Directory
                  </button>
                </div>
              ) : (
                conversations.map((conv) => {
                  const active = String(conv._id) === String(selectedConvId);
                  const other = conv.otherUser || { name: 'User', role: 'worker' };
                  return (
                    <button
                      key={conv._id}
                      type="button"
                      onClick={() => setSelectedConvId(conv._id)}
                      className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition ${
                        active
                          ? 'border-[#FFCA20] bg-[#FFFBEB] dark:border-[#FFCA20]/60 dark:bg-[#FFCA20]/10'
                          : 'border-neutral-200 bg-white hover:border-neutral-300 dark:border-neutral-800 dark:bg-neutral-900'
                      }`}
                    >
                      {other.avatarUrl ? (
                        <img
                          src={other.avatarUrl}
                          alt={other.name}
                          className="h-11 w-11 rounded-full object-cover"
                        />
                      ) : (
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#141414] font-display text-sm font-bold text-[#FFCA20]">
                          {other.name?.charAt(0)?.toUpperCase() || 'U'}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-bold text-[#141414] dark:text-white">
                            {other.name}
                          </span>
                          <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-bold uppercase text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
                            {other.role === 'hirer' ? 'Customer' : other.role}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-neutral-500 dark:text-neutral-400">
                          {conv.lastMessageText || 'Say hello to start chatting'}
                        </p>
                      </div>
                      {conv.unreadCount > 0 && (
                        <span className="rounded-full bg-[#FFCA20] px-2 py-0.5 text-xs font-extrabold text-[#141414]">
                          {conv.unreadCount}
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          )}
        </aside>

        {/* Right column: Active message thread */}
        <section className="cc-card flex h-[620px] flex-col overflow-hidden">
          {!activeConversation ? (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-[#FFCA20]/20 text-[#CA8A04]">
                <MessageCircle className="h-8 w-8" />
              </div>
              <h3 className="mt-4 font-display text-xl font-extrabold text-[#141414] dark:text-white">
                Select a conversation or start a new chat
              </h3>
              <p className="mt-2 max-w-md text-sm text-neutral-600 dark:text-neutral-400">
                Workers can message customers about active jobs and message fellow workers for teamwork or tools.
              </p>
              <button
                type="button"
                onClick={() => setShowDirectory(true)}
                className="cc-btn-primary mt-5 px-5 py-2.5 text-sm"
              >
                Browse Workers & Customers
              </button>
            </div>
          ) : (
            <>
              {/* Thread header */}
              <div className="flex items-center justify-between border-b border-neutral-200 bg-neutral-50/70 px-5 py-3.5 dark:border-neutral-800 dark:bg-neutral-900/60">
                <div className="flex items-center gap-3">
                  {activeConversation.otherUser?.avatarUrl ? (
                    <img
                      src={activeConversation.otherUser.avatarUrl}
                      alt={activeConversation.otherUser.name}
                      className="h-10 w-10 rounded-full object-cover"
                    />
                  ) : (
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#FFCA20] font-display text-sm font-extrabold text-[#141414]">
                      {activeConversation.otherUser?.name?.charAt(0)?.toUpperCase() || 'U'}
                    </div>
                  )}
                  <div>
                    <h3 className="font-display text-base font-bold text-[#141414] dark:text-white">
                      {activeConversation.otherUser?.name || 'Chat Partner'}
                    </h3>
                    <p className="text-xs text-neutral-500">
                      {activeConversation.otherUser?.role === 'hirer'
                        ? 'Customer / Hirer'
                        : activeConversation.otherUser?.role === 'worker'
                          ? 'Skilled Worker'
                          : 'Platform Member'}
                      {activeConversation.booking ? ' • Booking Linked' : ''}
                    </p>
                  </div>
                </div>
              </div>

              {/* Message feed */}
              <div className="flex-1 space-y-3 overflow-y-auto p-5">
                {loadingMsgs ? (
                  <p className="py-10 text-center text-sm text-neutral-500">Loading messages...</p>
                ) : messages.length === 0 ? (
                  <p className="py-10 text-center text-sm text-neutral-500">
                    No messages yet. Tap a quick reply below or type your message.
                  </p>
                ) : (
                  messages.map((msg) => {
                    const senderId = String(msg.sender?._id || msg.sender || '');
                    const mine = senderId === myUserId;
                    return (
                      <div key={msg._id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                        <div
                          className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${
                            mine
                              ? 'rounded-br-sm bg-[#141414] text-white dark:bg-[#FFCA20] dark:text-[#141414]'
                              : 'rounded-bl-sm border border-neutral-200 bg-white text-[#141414] dark:border-neutral-800 dark:bg-neutral-900 dark:text-white'
                          }`}
                        >
                          {msg.isQuickReply && (
                            <span className="mb-1 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider opacity-75">
                              <Sparkles className="h-3 w-3" /> Quick Reply
                            </span>
                          )}
                          <p className="whitespace-pre-wrap leading-relaxed">{msg.body}</p>
                          <div className="mt-1 flex items-center justify-end gap-1 text-[10px] opacity-65">
                            <span>
                              {new Date(msg.createdAt).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                            {mine && <CheckCheck className="h-3 w-3" />}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Quick replies */}
              <div className="flex gap-2 overflow-x-auto border-t border-neutral-200 bg-neutral-50/70 px-4 py-2 dark:border-neutral-800 dark:bg-neutral-900/40">
                {QUICK_REPLIES.map((qr) => (
                  <button
                    key={qr}
                    type="button"
                    disabled={sending}
                    onClick={() => handleSend(qr, true)}
                    className="shrink-0 rounded-full border border-neutral-200 bg-white px-3 py-1 text-xs font-medium text-neutral-700 transition hover:border-[#FFCA20] hover:bg-[#FFFBEB] dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200"
                  >
                    {qr}
                  </button>
                ))}
              </div>

              {/* Input bar */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSend();
                }}
                className="flex items-center gap-2 border-t border-neutral-200 p-4 dark:border-neutral-800"
              >
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Write a message..."
                  className="cc-input flex-1 text-sm"
                />
                <button
                  type="submit"
                  disabled={sending || !draft.trim()}
                  className="cc-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  Send
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
};

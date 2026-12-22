import { useState, useEffect, useRef } from "react";
import {
  Send,
  Image as ImageIcon,
  Search,
  Phone,
  Video,
  Info,
  Edit,
  CheckCheck,
  X,
  UserPlus
} from "lucide-react";
import { api } from "../services/api";
import { getAvatarUrl } from "../utils/avatar";
const MessagesView = ({
  currentUser,
  onSelectUser,
  preselectedUserId,
  onRequireAuth
}) => {
  const [conversations, setConversations] = useState([]);
  const [activeConvId, setActiveConvId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [showNewChatModal, setShowNewChatModal] = useState(false);
  const [allUsers, setAllUsers] = useState([]);
  const [isSending, setIsSending] = useState(false);
  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);
  useEffect(() => {
    if (!currentUser) return;
    loadConversations();
    loadAllUsers();
  }, [currentUser]);
  useEffect(() => {
    if (preselectedUserId && currentUser) {
      handleStartNewChat(preselectedUserId);
    }
  }, [preselectedUserId, currentUser]);
  useEffect(() => {
    if (activeConvId && currentUser) {
      loadMessages(activeConvId);
      const interval = setInterval(() => {
        loadMessages(activeConvId, true);
      }, 3e3);
      return () => clearInterval(interval);
    }
  }, [activeConvId, currentUser]);
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);
  const loadConversations = async () => {
    try {
      const list = await api.getConversations();
      setConversations(list);
      if (list.length > 0 && !activeConvId) {
        setActiveConvId(list[0].id);
      }
    } catch (err) {
      console.error("Failed to load conversations", err);
    }
  };
  const loadAllUsers = async () => {
    try {
      const users = await api.getUsers();
      setAllUsers(users);
    } catch (err) {
      console.error("Failed to load users", err);
    }
  };
  const loadMessages = async (convId, silent = false) => {
    try {
      const msgs = await api.getMessages(convId);
      setMessages(msgs);
    } catch (err) {
      if (!silent) console.error("Failed to load messages", err);
    }
  };
  const handleSendMessage = async (e, mediaUrl) => {
    if (e) e.preventDefault();
    if (!currentUser) {
      onRequireAuth?.();
      return;
    }
    if (!activeConvId || !inputText.trim() && !mediaUrl) return;
    const text = inputText.trim();
    setInputText("");
    setIsSending(true);
    try {
      const newMsg = await api.sendMessage(activeConvId, text, mediaUrl);
      setMessages((prev) => [...prev, newMsg]);
      loadConversations();
    } catch (err) {
      console.error("Failed to send message", err);
    } finally {
      setIsSending(false);
    }
  };
  const handleStartNewChat = async (targetUserId) => {
    if (!currentUser) {
      onRequireAuth?.();
      return;
    }
    try {
      const conv = await api.startConversation(targetUserId);
      setShowNewChatModal(false);
      await loadConversations();
      setActiveConvId(conv.id);
    } catch (err) {
      console.error("Failed to start chat", err);
    }
  };
  const handleImageUpload = (e) => {
    if (!currentUser) {
      e.target.value = "";
      onRequireAuth?.();
      return;
    }
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          handleSendMessage(void 0, event.target.result);
        }
      };
      reader.readAsDataURL(file);
    }
  };
  if (!currentUser) {
    return <div className="w-full max-w-md mx-auto py-24 px-4 text-center">
        <div className="w-16 h-16 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center mx-auto mb-4">
          <Send className="w-7 h-7 text-rose-500 rotate-12" />
        </div>
        <h3 className="text-xl font-bold text-white mb-2">Please log in to continue.</h3>
        <p className="text-xs text-zinc-400 mb-6">
          Sign in to view and send direct messages on Pixora.
        </p>
        <button
      onClick={() => onRequireAuth?.()}
      className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs transition-colors cursor-pointer"
    >
          Log In
        </button>
      </div>;
  }
  const activeConversation = conversations.find((c) => c.id === activeConvId);
  const activePartner = activeConversation?.participants.find((p) => p.id !== currentUser?.id) || activeConversation?.participants[0];
  const filteredConversations = conversations.filter((c) => {
    const partner = c.participants.find((p) => p.id !== currentUser?.id);
    if (!partner) return false;
    return partner.username.toLowerCase().includes(searchQuery.toLowerCase()) || partner.fullName.toLowerCase().includes(searchQuery.toLowerCase());
  });
  return <div className="w-full max-w-6xl mx-auto h-[calc(100vh-3.5rem)] md:h-[calc(100vh-2rem)] my-0 md:my-4 border-0 md:border border-zinc-800 rounded-none md:rounded-2xl overflow-hidden bg-black flex shadow-2xl">
      {
    /* ================= LEFT: CONVERSATIONS LIST ================= */
  }
      <div className={`w-full md:w-80 lg:w-96 border-r border-zinc-800 flex flex-col bg-zinc-950/60 ${activeConvId ? "hidden md:flex" : "flex"}`}>
        {
    /* Header */
  }
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800/80">
          <div className="flex items-center gap-2">
            <span className="font-bold text-base text-white">@{currentUser?.username}</span>
          </div>
          <button
    onClick={() => setShowNewChatModal(true)}
    className="p-2 text-zinc-400 hover:text-white rounded-xl hover:bg-zinc-900 transition-colors"
  >
            <Edit className="w-5 h-5 text-rose-400" />
          </button>
        </div>

        {
    /* Search */
  }
        <div className="px-4 py-3 border-b border-zinc-800/60">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
            <input
    type="text"
    value={searchQuery}
    onChange={(e) => setSearchQuery(e.target.value)}
    placeholder="Search chats..."
    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-zinc-400 focus:outline-none focus:border-rose-500"
  />
          </div>
        </div>

        {
    /* Conversations List */
  }
        <div className="flex-1 overflow-y-auto divide-y divide-zinc-900/60">
          {filteredConversations.length === 0 ? <div className="text-center py-12 text-xs text-zinc-400">
              No conversations found.
            </div> : filteredConversations.map((c) => {
    const partner = c.participants.find((p) => p.id !== currentUser?.id) || c.participants[0];
    const isSelected = c.id === activeConvId;
    return <div
      key={c.id}
      onClick={() => setActiveConvId(c.id)}
      className={`flex items-center gap-3.5 px-4 py-3.5 cursor-pointer transition-colors ${isSelected ? "bg-zinc-900" : "hover:bg-zinc-900/40"}`}
    >
                  <div className="relative flex-shrink-0">
                    <img
      src={getAvatarUrl(partner?.avatar)}
      alt={partner?.username}
      className="w-12 h-12 rounded-full object-cover ring-1 ring-zinc-800"
    />
                    <div className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-500 rounded-full ring-2 ring-black" />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-0.5">
                      <span className="font-semibold text-sm text-white truncate">
                        {partner?.fullName}
                      </span>
                      {c.lastMessage && <span className="text-[10px] text-zinc-400">
                          {new Date(c.lastMessage.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        </span>}
                    </div>
                    <div className="flex items-center justify-between">
                      <p className="text-xs text-zinc-400 truncate">
                        {c.lastMessage?.text || (c.lastMessage?.mediaUrl ? "\u{1F4F7} Photo" : "Started a conversation")}
                      </p>
                      {c.unreadCount > 0 && <span className="w-2 h-2 rounded-full bg-rose-500 flex-shrink-0 ml-1.5" />}
                    </div>
                  </div>
                </div>;
  })}
        </div>
      </div>

      {
    /* ================= RIGHT: ACTIVE CHAT ================= */
  }
      {activeConvId && activePartner ? <div className="flex-1 flex flex-col bg-black">
          {
    /* Header */
  }
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-800/80 bg-zinc-950/40">
            <div className="flex items-center gap-3">
              <button
    onClick={() => setActiveConvId(null)}
    className="md:hidden p-1 text-zinc-400 hover:text-white"
  >
                <X className="w-5 h-5" />
              </button>

              <div
    onClick={() => onSelectUser(activePartner.username)}
    className="flex items-center gap-2.5 cursor-pointer"
  >
                <div className="relative">
                  <img
    src={getAvatarUrl(activePartner.avatar)}
    alt={activePartner.username}
    className="w-9 h-9 rounded-full object-cover"
  />
                  <div className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 rounded-full ring-2 ring-black" />
                </div>
                <div>
                  <div className="font-bold text-sm text-white hover:underline">
                    {activePartner.fullName}
                  </div>
                  <div className="text-[10px] text-emerald-400 flex items-center gap-1">
                    Active now
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 text-zinc-400">
              <button className="p-2 hover:text-white transition-colors">
                <Phone className="w-5 h-5" />
              </button>
              <button className="p-2 hover:text-white transition-colors">
                <Video className="w-5 h-5" />
              </button>
              <button
    onClick={() => onSelectUser(activePartner.username)}
    className="p-2 hover:text-white transition-colors"
  >
                <Info className="w-5 h-5" />
              </button>
            </div>
          </div>

          {
    /* Messages Thread */
  }
          <div className="flex-1 p-5 overflow-y-auto space-y-3">
            {messages.map((m) => {
    const isMine = m.senderId === currentUser?.id;
    return <div
      key={m.id}
      className={`flex flex-col ${isMine ? "items-end" : "items-start"}`}
    >
                  <div
      className={`max-w-[75%] rounded-2xl p-3 text-sm shadow-sm ${isMine ? "bg-rose-600 text-white rounded-br-sm" : "bg-zinc-800/90 text-zinc-100 rounded-bl-sm"}`}
    >
                    {m.mediaUrl && <div className="rounded-xl overflow-hidden mb-1.5 max-w-xs">
                        <img src={m.mediaUrl} alt="media" className="w-full h-auto object-cover" />
                      </div>}
                    {m.text && <p className="leading-snug">{m.text}</p>}
                  </div>

                  <div className="flex items-center gap-1 mt-1 text-[10px] text-zinc-400 px-1">
                    <span>
                      {new Date(m.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </span>
                    {isMine && <CheckCheck className="w-3 h-3 text-rose-400" />}
                  </div>
                </div>;
  })}
            <div ref={messagesEndRef} />
          </div>

          {
    /* Message Input Bar */
  }
          <form
    onSubmit={handleSendMessage}
    className="p-3 border-t border-zinc-800 bg-zinc-950/60 flex items-center gap-2"
  >
            <button
    type="button"
    onClick={() => fileInputRef.current?.click()}
    className="p-2 text-zinc-400 hover:text-rose-400 transition-colors"
  >
              <ImageIcon className="w-5 h-5" />
            </button>
            <input
    ref={fileInputRef}
    type="file"
    accept="image/*"
    className="hidden"
    onChange={handleImageUpload}
  />

            <input
    type="text"
    value={inputText}
    onChange={(e) => setInputText(e.target.value)}
    placeholder="Message..."
    className="flex-1 bg-zinc-900 border border-zinc-800 rounded-full px-4 py-2.5 text-sm text-white placeholder-zinc-400 focus:outline-none focus:border-rose-500"
  />

            {inputText.trim() ? <button
    type="submit"
    disabled={isSending}
    className="p-2.5 bg-rose-600 hover:bg-rose-500 text-white rounded-full transition-colors flex-shrink-0 shadow-md"
  >
                <Send className="w-4 h-4" />
              </button> : <div className="flex items-center gap-1">
                {["\u2764\uFE0F", "\u{1F525}", "\u2728"].map((emoji) => <button
    key={emoji}
    type="button"
    onClick={() => handleSendMessage(void 0, void 0)}
    className="p-1 hover:scale-125 transition-transform text-lg"
  >
                    {emoji}
                  </button>)}
              </div>}
          </form>
        </div> : <div className="hidden md:flex flex-1 flex-col items-center justify-center p-8 text-center text-zinc-400 bg-black">
          <div className="w-20 h-20 rounded-full border-2 border-zinc-800 flex items-center justify-center mb-4">
            <Send className="w-10 h-10 text-rose-500 rotate-12" />
          </div>
          <h3 className="text-xl font-bold text-white mb-1">Your Messages</h3>
          <p className="text-xs text-zinc-400 mb-5 max-w-xs">
            Send private photos and messages to a friend or creator on Pixora.
          </p>
          <button
    onClick={() => setShowNewChatModal(true)}
    className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs shadow-lg transition-colors"
  >
            Send Message
          </button>
        </div>}

      {
    /* ================= NEW CHAT MODAL ================= */
  }
      {showNewChatModal && <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-zinc-950 border border-zinc-800 rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[80vh]">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-800">
              <span className="font-bold text-sm text-white">New Message</span>
              <button
    onClick={() => setShowNewChatModal(false)}
    className="p-1 text-zinc-400 hover:text-white"
  >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 border-b border-zinc-800">
              <span className="text-xs font-semibold text-zinc-400 block mb-1">Send to:</span>
            </div>

            <div className="flex-1 overflow-y-auto p-2 space-y-1">
              {allUsers.map((u) => <div
    key={u.id}
    onClick={() => handleStartNewChat(u.id)}
    className="flex items-center gap-3 p-3 rounded-xl hover:bg-zinc-900 cursor-pointer transition-colors"
  >
                  <img src={getAvatarUrl(u.avatar)} alt={u.username} className="w-10 h-10 rounded-full object-cover" />
                  <div className="flex-1">
                    <div className="font-semibold text-sm text-white">{u.fullName}</div>
                    <div className="text-xs text-zinc-400">@{u.username}</div>
                  </div>
                  <UserPlus className="w-4 h-4 text-rose-400" />
                </div>)}
            </div>
          </div>
        </div>}
    </div>;
};
export {
  MessagesView
};

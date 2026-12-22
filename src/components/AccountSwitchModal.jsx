import { useState, useEffect } from "react";
import {
  X,
  Users,
  CheckCircle2,
  LogOut,
  UserPlus,
  RefreshCw
} from "lucide-react";
import { api } from "../services/api";
import { getAvatarUrl } from "../utils/avatar";
const AccountSwitchModal = ({
  isOpen,
  onClose,
  currentUser,
  onUserSwitched,
  onOpenRegister,
  onLogout
}) => {
  const [accounts, setAccounts] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [switchingId, setSwitchingId] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);
  useEffect(() => {
    if (isOpen && currentUser) {
      setErrorMsg(null);
      loadAccounts();
    }
  }, [isOpen, currentUser]);
  const loadAccounts = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const list = await api.getAccounts();
      setAccounts(list);
    } catch (err) {
      console.error("Failed to load accounts:", err);
      setErrorMsg(err.message || "Could not load accounts.");
    } finally {
      setIsLoading(false);
    }
  };
  if (!isOpen) return null;
  const handleSwitch = async (userId) => {
    if (currentUser?.id === userId) return;
    setSwitchingId(userId);
    setErrorMsg(null);
    try {
      const switchedUser = await api.switchUser(userId);
      onUserSwitched(switchedUser);
      onClose();
    } catch (err) {
      console.error("Failed to switch account:", err);
      setErrorMsg(err.message || "Failed to switch account. Please try again.");
    } finally {
      setSwitchingId(null);
    }
  };
  return <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="relative w-full max-w-md bg-zinc-950 border border-zinc-800 rounded-3xl p-6 shadow-2xl text-white">
        {
    /* Close Button */
  }
        <button
    onClick={onClose}
    className="absolute top-5 right-5 p-1 text-zinc-400 hover:text-white rounded-full hover:bg-zinc-900 transition-colors cursor-pointer"
  >
          <X className="w-5 h-5" />
        </button>

        {
    /* Header */
  }
        <div className="text-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center mx-auto mb-3 text-rose-500 shadow-inner">
            <Users className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold font-brand">Switch Account</h2>
          <p className="text-xs text-zinc-400 mt-1">
            Switch between authenticated Pixora accounts or sign into another profile
          </p>
        </div>

        {errorMsg && <div className="mb-4 p-3 rounded-xl bg-red-950/60 border border-red-700/40 text-xs text-red-200">
            {errorMsg}
          </div>}

        {
    /* Current Account Card */
  }
        {currentUser && <div className="mb-4 p-3.5 rounded-2xl bg-rose-950/20 border border-rose-500/30 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="relative">
                <img
    src={getAvatarUrl(currentUser.avatar, currentUser.gender)}
    alt={currentUser.username}
    className="w-11 h-11 rounded-full object-cover ring-2 ring-rose-500"
  />
                <span className="absolute -bottom-1 -right-1 w-4 h-4 bg-emerald-500 border-2 border-black rounded-full" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-bold text-white">{currentUser.fullName}</span>
                  {currentUser.isVerified && <CheckCircle2 className="w-3.5 h-3.5 text-sky-400 fill-sky-400/20" />}
                </div>
                <div className="text-xs text-zinc-400">@{currentUser.username}</div>
              </div>
            </div>
            <span className="text-[10px] font-bold px-2 py-1 bg-rose-500/20 text-rose-300 rounded-lg border border-rose-500/30">
              Active
            </span>
          </div>}

        {
    /* Accounts List */
  }
        <div className="space-y-2 mb-5 max-h-52 overflow-y-auto pr-1">
          <label className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider block px-1">
            Available Accounts
          </label>

          {isLoading ? <div className="py-8 flex justify-center text-zinc-500">
              <RefreshCw className="w-5 h-5 animate-spin" />
            </div> : accounts.filter((acc) => acc.id !== currentUser?.id).map((acc) => <button
    key={acc.id}
    onClick={() => handleSwitch(acc.id)}
    disabled={switchingId === acc.id}
    className="w-full p-3 rounded-2xl bg-zinc-900/60 hover:bg-zinc-800 border border-zinc-800/80 hover:border-zinc-700 transition-all flex items-center justify-between group cursor-pointer text-left"
  >
                  <div className="flex items-center gap-3">
                    <img
    src={getAvatarUrl(acc.avatar, acc.gender)}
    alt={acc.username}
    className="w-10 h-10 rounded-full object-cover ring-1 ring-zinc-700 group-hover:ring-rose-500 transition-all"
  />
                    <div>
                      <div className="text-xs font-bold text-zinc-200 group-hover:text-white flex items-center gap-1">
                        <span>{acc.fullName}</span>
                        {acc.isVerified && <CheckCircle2 className="w-3 h-3 text-sky-400 fill-sky-400/20" />}
                      </div>
                      <div className="text-[11px] text-zinc-400">@{acc.username}</div>
                    </div>
                  </div>

                  <span className="text-xs text-rose-400 font-semibold group-hover:underline flex items-center gap-1">
                    {switchingId === acc.id ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : "Switch"}
                  </span>
                </button>)}

          {!isLoading && accounts.length <= 1 && <div className="text-center py-4 text-xs text-zinc-500 bg-zinc-900/30 rounded-2xl border border-dashed border-zinc-800">
              No other accounts registered on this device yet.
            </div>}
        </div>

        {
    /* Action Buttons */
  }
        <div className="space-y-2 pt-2 border-t border-zinc-800/80">
          <button
    onClick={() => {
      onClose();
      onOpenRegister();
    }}
    className="w-full py-2.5 px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 hover:border-zinc-700 text-xs font-semibold text-zinc-200 hover:text-white flex items-center justify-center gap-2 transition-all cursor-pointer"
  >
            <UserPlus className="w-4 h-4 text-rose-400" />
            <span>Register or Add Another Account</span>
          </button>

          <button
    onClick={() => {
      onClose();
      onLogout();
    }}
    className="w-full py-2.5 px-4 rounded-xl bg-red-950/20 hover:bg-red-900/40 border border-red-900/40 text-xs font-semibold text-red-300 hover:text-red-200 flex items-center justify-center gap-2 transition-all cursor-pointer"
  >
            <LogOut className="w-4 h-4 text-red-400" />
            <span>Log Out of Pixora</span>
          </button>
        </div>
      </div>
    </div>;
};
export {
  AccountSwitchModal
};

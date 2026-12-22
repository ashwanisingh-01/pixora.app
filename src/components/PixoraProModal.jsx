import { useState } from "react";
import { X, CheckCircle2, CreditCard, Sparkles, Lock, RefreshCw } from "lucide-react";
import confetti from "canvas-confetti";
import { api } from "../services/api";
const PixoraProModal = ({
  isOpen,
  onClose,
  currentUser,
  onVerifiedSuccess
}) => {
  const [cardNumber, setCardNumber] = useState("4242 \u2022\u2022\u2022\u2022 \u2022\u2022\u2022\u2022 4242");
  const [expiry, setExpiry] = useState("12/28");
  const [cvc, setCvc] = useState("888");
  const [cardName, setCardName] = useState(currentUser?.fullName || "");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  if (!isOpen) return null;
  const handlePayment = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const updatedUser = await api.verifyProPayment("pro_creator_subscription");
      confetti({
        particleCount: 80,
        spread: 70,
        origin: { y: 0.6 }
      });
      onVerifiedSuccess(updatedUser);
      onClose();
    } catch (err) {
      setErrorMsg(err.message || "Payment processing failed. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };
  return <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="relative w-full max-w-md bg-zinc-950 border border-zinc-800 rounded-3xl p-6 md:p-8 shadow-2xl text-white">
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
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-sky-500 via-indigo-600 to-rose-500 flex items-center justify-center mx-auto mb-3 shadow-lg shadow-sky-500/20">
            <CheckCircle2 className="w-8 h-8 text-white" />
          </div>
          <h2 className="text-xl font-bold font-brand tracking-tight">
            Pixora Creator Pro
          </h2>
          <p className="text-xs text-zinc-400 mt-1">
            Get the official Verified Blue Badge & creator analytics
          </p>
        </div>

        {
    /* Benefits list */
  }
        <div className="p-3.5 bg-zinc-900/60 border border-zinc-800 rounded-2xl space-y-2 mb-5 text-xs">
          <div className="flex items-center gap-2 text-zinc-200">
            <CheckCircle2 className="w-4 h-4 text-sky-400 flex-shrink-0" />
            <span>Official Blue Checkmark verified creator badge</span>
          </div>
          <div className="flex items-center gap-2 text-zinc-200">
            <CheckCircle2 className="w-4 h-4 text-sky-400 flex-shrink-0" />
            <span>High-bitrate 4K photos & reels publishing</span>
          </div>
          <div className="flex items-center gap-2 text-zinc-200">
            <CheckCircle2 className="w-4 h-4 text-sky-400 flex-shrink-0" />
            <span>Priority feed placement & creator insights</span>
          </div>
        </div>

        {errorMsg && <div className="mb-4 p-3 bg-red-950/60 border border-red-600/40 rounded-xl text-red-200 text-xs">
            {errorMsg}
          </div>}

        {
    /* Secure Checkout Form */
  }
        <form onSubmit={handlePayment} className="space-y-4">
          <div className="flex items-center justify-between p-3 bg-zinc-900 border border-zinc-800 rounded-xl text-xs">
            <span className="font-semibold text-zinc-300">Creator Pro Plan</span>
            <span className="font-bold text-white text-sm">$7.99 / month</span>
          </div>

          <div>
            <label className="text-xs font-semibold text-zinc-300 block mb-1">
              Cardholder Name
            </label>
            <input
    type="text"
    required
    value={cardName}
    onChange={(e) => setCardName(e.target.value)}
    placeholder="Full name on card"
    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-sky-500"
  />
          </div>

          <div>
            <label className="text-xs font-semibold text-zinc-300 block mb-1">
              Card Information
            </label>
            <div className="relative">
              <CreditCard className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
              <input
    type="text"
    required
    value={cardNumber}
    onChange={(e) => setCardNumber(e.target.value)}
    placeholder="4242 4242 4242 4242"
    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-10 pr-3.5 py-2.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-sky-500"
  />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-zinc-300 block mb-1">Expiry</label>
              <input
    type="text"
    required
    value={expiry}
    onChange={(e) => setExpiry(e.target.value)}
    placeholder="MM/YY"
    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-sky-500"
  />
            </div>
            <div>
              <label className="text-xs font-semibold text-zinc-300 block mb-1">CVC</label>
              <input
    type="text"
    required
    value={cvc}
    onChange={(e) => setCvc(e.target.value)}
    placeholder="123"
    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-sky-500"
  />
            </div>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-zinc-500 justify-center pt-1">
            <Lock className="w-3.5 h-3.5 text-emerald-500" />
            <span>End-to-end 256-bit encrypted server verification</span>
          </div>

          <button
    type="submit"
    disabled={isLoading}
    className="w-full py-3 rounded-xl bg-gradient-to-r from-sky-600 via-indigo-600 to-rose-600 hover:from-sky-500 hover:to-rose-500 text-white font-bold text-xs shadow-lg shadow-sky-600/20 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
  >
            {isLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <>
                <Sparkles className="w-4 h-4" />
                <span>Activate Pixora Verified Pro</span>
              </>}
          </button>
        </form>
      </div>
    </div>;
};
export {
  PixoraProModal
};

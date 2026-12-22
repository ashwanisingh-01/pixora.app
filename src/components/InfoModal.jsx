import { X, Shield, BookOpen, HelpCircle, FileText, CheckCircle2 } from "lucide-react";
const InfoModal = ({
  isOpen,
  onClose,
  activeTab,
  onSelectTab
}) => {
  if (!isOpen) return null;
  return <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="relative w-full max-w-2xl bg-zinc-950 border border-zinc-800 rounded-3xl p-6 md:p-8 shadow-2xl text-white max-h-[85vh] flex flex-col">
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
    /* Navigation Tabs */
  }
        <div className="flex items-center gap-2 border-b border-zinc-800 pb-4 mb-5 overflow-x-auto">
          <button
    onClick={() => onSelectTab("about")}
    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${activeTab === "about" ? "bg-rose-600 text-white shadow-md" : "text-zinc-400 hover:text-white hover:bg-zinc-900"}`}
  >
            <BookOpen className="w-3.5 h-3.5" />
            <span>About Pixora</span>
          </button>

          <button
    onClick={() => onSelectTab("help")}
    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${activeTab === "help" ? "bg-rose-600 text-white shadow-md" : "text-zinc-400 hover:text-white hover:bg-zinc-900"}`}
  >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Help & Support</span>
          </button>

          <button
    onClick={() => onSelectTab("privacy")}
    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${activeTab === "privacy" ? "bg-rose-600 text-white shadow-md" : "text-zinc-400 hover:text-white hover:bg-zinc-900"}`}
  >
            <Shield className="w-3.5 h-3.5" />
            <span>Privacy Policy</span>
          </button>

          <button
    onClick={() => onSelectTab("terms")}
    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${activeTab === "terms" ? "bg-rose-600 text-white shadow-md" : "text-zinc-400 hover:text-white hover:bg-zinc-900"}`}
  >
            <FileText className="w-3.5 h-3.5" />
            <span>Terms of Service</span>
          </button>
        </div>

        {
    /* Tab Content */
  }
        <div className="overflow-y-auto pr-2 space-y-4 text-xs text-zinc-300 leading-relaxed">
          {activeTab === "about" && <div className="space-y-4">
              <h3 className="text-base font-bold text-white font-brand">About Pixora</h3>
              <p>
                Pixora is a next-generation visual social platform built for photographers, digital artists, creators, and visual storytellers worldwide.
              </p>
              <div className="p-4 rounded-2xl bg-zinc-900/60 border border-zinc-800 space-y-2">
                <h4 className="font-bold text-white text-xs">Our Core Values</h4>
                <ul className="space-y-1.5 list-disc list-inside text-zinc-400 text-[11px]">
                  <li>Creator Sovereignty: You own 100% of your visual content and rights.</li>
                  <li>Clean Aesthetics: Ultra-fast, responsive, zero-distraction social feeds.</li>
                  <li>Security First: Cryptographic email verification and session token authentication.</li>
                </ul>
              </div>
              <p className="text-[11px] text-zinc-400">
                Version 2.4.0 • Built with precision for high-resolution visual storytelling.
              </p>
            </div>}

          {activeTab === "help" && <div className="space-y-4">
              <h3 className="text-base font-bold text-white font-brand">Help & Support Center</h3>
              <p>
                Need assistance with your account, photo uploads, or verification? Here are quick answers:
              </p>
              <div className="space-y-3">
                <div className="p-3.5 bg-zinc-900/60 border border-zinc-800 rounded-xl space-y-1">
                  <div className="font-bold text-white text-xs">How do I verify my email with 6-digit OTP?</div>
                  <p className="text-[11px] text-zinc-400">
                    Enter your email during registration. A 6-digit code will be dispatched to your inbox. Enter the code in the 6-digit input boxes to activate your account.
                  </p>
                </div>

                <div className="p-3.5 bg-zinc-900/60 border border-zinc-800 rounded-xl space-y-1">
                  <div className="font-bold text-white text-xs">How do I switch between multiple accounts?</div>
                  <p className="text-[11px] text-zinc-400">
                    Click "Switch Account" from your profile or sidebar to switch sessions instantaneously between any registered accounts.
                  </p>
                </div>

                <div className="p-3.5 bg-zinc-900/60 border border-zinc-800 rounded-xl space-y-1">
                  <div className="font-bold text-white text-xs">How do I delete a post?</div>
                  <p className="text-[11px] text-zinc-400">
                    Open the three-dots menu on any post you published and choose "Delete Post". It will immediately be removed.
                  </p>
                </div>
              </div>
            </div>}

          {activeTab === "privacy" && <div className="space-y-4">
              <h3 className="text-base font-bold text-white font-brand">Privacy Policy</h3>
              <p>
                Pixora is committed to protecting your privacy and security. We collect only the information necessary to provide an authentic social experience.
              </p>
              <div className="p-4 rounded-2xl bg-zinc-900/60 border border-zinc-800 space-y-2">
                <div className="flex items-center gap-2 text-rose-400 font-bold text-xs">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Zero Third-Party Data Selling</span>
                </div>
                <p className="text-[11px] text-zinc-400">
                  We never sell, rent, or lease your personal data or visual media to third-party ad networks or data brokers.
                </p>
              </div>
              <p className="text-[11px] text-zinc-400 leading-normal">
                Your email is used solely for secure 6-digit OTP verification and important account notifications. You have the right to request data deletion at any time.
              </p>
            </div>}

          {activeTab === "terms" && <div className="space-y-4">
              <h3 className="text-base font-bold text-white font-brand">Terms of Service</h3>
              <p>
                By using Pixora, you agree to our community standards and creator guidelines.
              </p>
              <div className="p-4 rounded-2xl bg-zinc-900/60 border border-zinc-800 space-y-2">
                <h4 className="font-bold text-white text-xs">Community Guidelines</h4>
                <ul className="space-y-1.5 list-disc list-inside text-zinc-400 text-[11px]">
                  <li>Respect intellectual property: only upload media you created or have permission to share.</li>
                  <li>No harassment, hate speech, or malicious impersonation.</li>
                  <li>Maintain authentic engagement and transparent creator interactions.</li>
                </ul>
              </div>
            </div>}
        </div>

        {
    /* Footer */
  }
        <div className="pt-4 border-t border-zinc-800 mt-4 flex items-center justify-between text-[11px] text-zinc-500">
          <span>© 2026 PIXORA INC. ALL RIGHTS RESERVED.</span>
          <button
    onClick={onClose}
    className="px-4 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-200 text-xs font-semibold cursor-pointer"
  >
            Close
          </button>
        </div>
      </div>
    </div>;
};
export {
  InfoModal
};

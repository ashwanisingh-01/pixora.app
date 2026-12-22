import { useState, useRef, useEffect } from "react";
import {
  X,
  Mail,
  User as UserIcon,
  ShieldCheck,
  CheckCircle2,
  Sparkles,
  ArrowRight,
  RefreshCw,
  Upload,
  MapPin
} from "lucide-react";
import { api } from "../services/api";
import { DEFAULT_AVATAR_ICON, FEMALE_AVATAR_ICON } from "../utils/avatar";
const RegisterModal = ({
  isOpen,
  onClose,
  onUserRegistered,
  currentEmail,
  initialMode = "login",
  authNotice = null,
  dismissible = true
}) => {
  const [mode, setMode] = useState(initialMode);
  const [step, setStep] = useState("details");
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState(currentEmail || "");
  const [address, setAddress] = useState("");
  const [gender, setGender] = useState("male");
  const [avatar, setAvatar] = useState(DEFAULT_AVATAR_ICON);
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [usernameOrEmail, setUsernameOrEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [infoMsg, setInfoMsg] = useState(null);
  const otpInputsRef = useRef([]);
  const galleryInputRef = useRef(null);
  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setStep("details");
      setErrorMsg(null);
      setInfoMsg(null);
      setOtp(["", "", "", "", "", ""]);
    }
  }, [isOpen, initialMode]);
  useEffect(() => {
    if (gender === "male" && (!avatar || avatar.includes("unsplash") || avatar === FEMALE_AVATAR_ICON)) {
      setAvatar(DEFAULT_AVATAR_ICON);
    } else if (gender === "female" && (!avatar || avatar.includes("unsplash") || avatar === DEFAULT_AVATAR_ICON)) {
      setAvatar(FEMALE_AVATAR_ICON);
    }
  }, [gender]);
  useEffect(() => {
    if (step === "otp") {
      setTimeout(() => {
        otpInputsRef.current[0]?.focus();
      }, 100);
    }
  }, [step]);
  if (!isOpen) return null;
  const handleSendOtp = async (e) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    if (mode === "login") {
      if (!usernameOrEmail.trim()) {
        setErrorMsg("Please enter your username or email address");
        return;
      }
      setIsLoading(true);
      try {
        const res = await api.requestLoginOtp(usernameOrEmail.trim());
        setInfoMsg(res.message || "Verification code sent. Please check your inbox.");
        setEmail(res.email);
        setStep("otp");
      } catch (err) {
        setErrorMsg(err.message || "Failed to request login code. User may not exist.");
      } finally {
        setIsLoading(false);
      }
      return;
    }
    if (!fullName.trim()) {
      setErrorMsg("Please enter your full name");
      return;
    }
    if (!username.trim()) {
      setErrorMsg("Please enter a username");
      return;
    }
    if (username.trim().length < 3) {
      setErrorMsg("Username must be at least 3 characters");
      return;
    }
    if (!email.trim() || !email.includes("@")) {
      setErrorMsg("Please enter a valid email address");
      return;
    }
    setIsLoading(true);
    try {
      const res = await api.sendOtp(email.trim());
      setInfoMsg(res.message || "Verification code sent to your email. Please check your inbox.");
      setStep("otp");
    } catch (err) {
      setErrorMsg(err.message || "We could not send the verification email. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };
  const handleOtpChange = (index, value) => {
    const digitsOnly = value.replace(/\D/g, "");
    if (digitsOnly.length > 1) {
      const newOtp2 = [...otp];
      for (let i = 0; i < 6 && i < digitsOnly.length; i++) {
        newOtp2[i] = digitsOnly[i];
      }
      setOtp(newOtp2);
      otpInputsRef.current[Math.min(digitsOnly.length, 5)]?.focus();
      return;
    }
    if (!/^\d*$/.test(value)) return;
    const newOtp = [...otp];
    newOtp[index] = value.slice(-1);
    setOtp(newOtp);
    if (value && index < 5) {
      otpInputsRef.current[index + 1]?.focus();
    }
  };
  const handleOtpKeyDown = (index, e) => {
    if (e.key === "Backspace") {
      if (!otp[index] && index > 0) {
        const newOtp = [...otp];
        newOtp[index - 1] = "";
        setOtp(newOtp);
        otpInputsRef.current[index - 1]?.focus();
      } else {
        const newOtp = [...otp];
        newOtp[index] = "";
        setOtp(newOtp);
      }
    } else if (e.key === "ArrowLeft" && index > 0) {
      otpInputsRef.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < 5) {
      otpInputsRef.current[index + 1]?.focus();
    }
  };
  const handlePasteOtp = (e) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData("text").trim().replace(/\D/g, "");
    if (pastedData.length >= 6) {
      const digits = pastedData.slice(0, 6).split("");
      setOtp(digits);
      otpInputsRef.current[5]?.focus();
    } else if (pastedData.length > 0) {
      const newOtp = [...otp];
      for (let i = 0; i < pastedData.length && i < 6; i++) {
        newOtp[i] = pastedData[i];
      }
      setOtp(newOtp);
      otpInputsRef.current[Math.min(pastedData.length, 5)]?.focus();
    }
  };
  const handleCompleteAuth = async (e) => {
    e.preventDefault();
    setErrorMsg(null);
    const fullOtp = otp.join("").trim();
    if (fullOtp.length !== 6) {
      setErrorMsg("Please enter all 6 digits of your verification code");
      return;
    }
    setIsLoading(true);
    try {
      if (mode === "login") {
        const loggedInUser = await api.verifyLoginOtp(email, fullOtp);
        onUserRegistered(loggedInUser);
        onClose();
      } else {
        const newUser = await api.registerWithOtp({
          fullName: fullName.trim(),
          username: username.trim().toLowerCase().replace(/[^a-z0-9._]/g, ""),
          email: email.trim().toLowerCase(),
          gender,
          otp: fullOtp,
          avatar,
          address: address.trim() || void 0
        });
        onUserRegistered(newUser);
        onClose();
      }
    } catch (err) {
      setErrorMsg(err.message || "Verification failed. Please check the 6-digit code.");
    } finally {
      setIsLoading(false);
    }
  };
  const handleResendOtp = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      if (mode === "login") {
        const res = await api.requestLoginOtp(usernameOrEmail.trim());
        setInfoMsg(res.message || "Verification code sent. Please check your inbox.");
      } else {
        const res = await api.sendOtp(email.trim());
        setInfoMsg(res.message || "Verification code sent. Please check your inbox.");
      }
    } catch (err) {
      setErrorMsg(err.message || "We could not send the verification email. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };
  const handleGalleryUpload = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          setAvatar(event.target.result);
        }
      };
      reader.readAsDataURL(file);
    }
  };
  return <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="relative w-full max-w-md bg-zinc-950 border border-zinc-800 rounded-3xl p-6 md:p-8 shadow-2xl text-white animate-in fade-in zoom-in-95 duration-200">
        {
    /* Close Button */
  }
        {dismissible && <button
    onClick={onClose}
    className="absolute top-5 right-5 p-1 text-zinc-400 hover:text-white rounded-full hover:bg-zinc-900 transition-colors cursor-pointer"
  >
          <X className="w-5 h-5" />
        </button>}

        {
    /* Modal Header */
  }
        <div className="text-center mb-5">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-rose-600 to-amber-500 flex items-center justify-center mx-auto mb-3 shadow-lg shadow-rose-600/20">
            <Sparkles className="w-5.5 h-5.5 text-white" />
          </div>
          <h2 className="text-lg font-bold font-brand tracking-tight">
            {step === "otp" ? "Verify Security Code" : mode === "register" ? "Create Pixora Account" : "Log In to Pixora"}
          </h2>
          <p className="text-xs text-zinc-400 mt-1">
            {step === "otp" ? `Enter the 6-digit verification code sent to ${email}` : mode === "register" ? "Complete your profile details to register on Pixora" : "Enter your username or email to verify and log in"}
          </p>
        </div>

        {
    /* Tab Selector (only visible in details step) */
  }
        {step === "details" && <div className="flex border-b border-zinc-800 mb-5">
            <button
    type="button"
    onClick={() => {
      setMode("register");
      setErrorMsg(null);
      setInfoMsg(null);
    }}
    className={`flex-1 pb-2.5 text-xs font-bold uppercase tracking-wider border-b-2 transition-colors cursor-pointer ${mode === "register" ? "border-rose-500 text-rose-400" : "border-transparent text-zinc-500 hover:text-zinc-300"}`}
  >
              Register
            </button>
            <button
    type="button"
    onClick={() => {
      setMode("login");
      setErrorMsg(null);
      setInfoMsg(null);
    }}
    className={`flex-1 pb-2.5 text-xs font-bold uppercase tracking-wider border-b-2 transition-colors cursor-pointer ${mode === "login" ? "border-rose-500 text-rose-400" : "border-transparent text-zinc-500 hover:text-zinc-300"}`}
  >
              Log In
            </button>
          </div>}

        {
    /* Auth Notice / Error / Info Banners */
  }
        {authNotice && !errorMsg && !infoMsg && step === "details" && <div className="mb-4 p-3 bg-amber-950/50 border border-amber-500/40 rounded-xl text-amber-200 text-xs flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-amber-400 flex-shrink-0" />
            <span className="font-semibold">{authNotice}</span>
          </div>}

        {errorMsg && <div className="mb-4 p-3 bg-red-950/60 border border-red-600/40 rounded-xl text-red-200 text-xs flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-red-400 flex-shrink-0" />
            <span className="leading-snug">{errorMsg}</span>
          </div>}

        {infoMsg && <div className="mb-4 p-3 bg-emerald-950/50 border border-emerald-600/40 rounded-xl text-emerald-200 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
            <span className="font-semibold">{infoMsg}</span>
          </div>}

        {
    /* STEP 1: Registration / Login Inputs */
  }
        {step === "details" && (mode === "login" ? <form onSubmit={handleSendOtp} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-zinc-300 block mb-1.5">
                  Username or Email Address <span className="text-rose-400">*</span>
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                  <input
    type="text"
    required
    value={usernameOrEmail}
    onChange={(e) => setUsernameOrEmail(e.target.value)}
    placeholder="e.g. yourusername or you@gmail.com"
    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-10 pr-3 py-2.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-rose-500"
  />
                </div>
                <span className="text-[10px] text-zinc-400 mt-1 block">
                  A secure 6-digit login verification code will be sent to your registered email address.
                </span>
              </div>

              <div className="pt-2">
                <button
    type="submit"
    disabled={isLoading}
    className="w-full py-3 rounded-xl bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-500 hover:to-amber-500 text-white font-bold text-xs shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 animate-pulse-subtle"
  >
                  {isLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <>
                      <span>Send Verification Code</span>
                      <ArrowRight className="w-4 h-4" />
                    </>}
                </button>
              </div>

              <div className="text-center pt-2">
                <p className="text-xs text-zinc-500">
                  Don't have an account yet?{" "}
                  <button
    type="button"
    onClick={() => {
      setMode("register");
      setErrorMsg(null);
      setInfoMsg(null);
    }}
    className="text-rose-400 font-bold hover:underline cursor-pointer"
  >
                    Register here
                  </button>
                </p>
              </div>
            </form> : <form onSubmit={handleSendOtp} className="space-y-4">
              {
    /* Gender Selection */
  }
              <div>
                <label className="text-xs font-semibold text-zinc-300 block mb-1.5">
                  Select Gender <span className="text-rose-400">*</span>
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
    type="button"
    onClick={() => setGender("male")}
                    className={`py-2.5 px-4 rounded-xl border flex items-center justify-center gap-2.5 font-bold text-xs transition-all cursor-pointer ${gender === "male" ? "bg-zinc-800 border-zinc-500 text-white shadow-md ring-1 ring-zinc-500/50" : "bg-zinc-900 border-zinc-800 text-zinc-400 hover:border-zinc-700 hover:text-white"}`}
  >
                    <img src={DEFAULT_AVATAR_ICON} alt="male icon" className="w-5 h-5 rounded-full" />
                    <span>Male</span>
                    {gender === "male" && <CheckCircle2 className="w-4 h-4 text-zinc-300 ml-auto" />}
                  </button>

                  <button
    type="button"
    onClick={() => setGender("female")}
    className={`py-2.5 px-4 rounded-xl border flex items-center justify-center gap-2.5 font-bold text-xs transition-all cursor-pointer ${gender === "female" ? "bg-rose-600/20 border-rose-500 text-rose-300 shadow-md ring-1 ring-rose-500/50" : "bg-zinc-900 border-zinc-800 text-zinc-400 hover:border-zinc-700 hover:text-white"}`}
  >
                    <img src={FEMALE_AVATAR_ICON} alt="female icon" className="w-5 h-5 rounded-full" />
                    <span>Female</span>
                    {gender === "female" && <CheckCircle2 className="w-4 h-4 text-rose-400 ml-auto" />}
                  </button>
                </div>
              </div>

              {
    /* Avatar Preview & Upload */
  }
              <div className="flex items-center gap-3 p-2.5 bg-zinc-900/60 border border-zinc-800 rounded-2xl">
                <img
    src={avatar}
    alt="preview"
    className="w-12 h-12 rounded-full object-cover ring-2 ring-rose-500"
  />
                <div className="flex-1">
                  <button
    type="button"
    onClick={() => galleryInputRef.current?.click()}
    className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
  >
                    <Upload className="w-3.5 h-3.5 text-rose-400" />
                    Choose from Gallery
                  </button>
                  <input
    ref={galleryInputRef}
    type="file"
    accept="image/*"
    className="hidden"
    onChange={handleGalleryUpload}
  />
                  <span className="text-[10px] text-zinc-400 block mt-0.5">
                    Default {gender === "male" ? "Male" : "Female"} icon selected
                  </span>
                </div>
              </div>

              {
    /* Full Name */
  }
              <div>
                <label className="text-xs font-semibold text-zinc-300 block mb-1">
                  Full Name <span className="text-rose-400">*</span>
                </label>
                <div className="relative">
                  <UserIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                  <input
    type="text"
    required
    value={fullName}
    onChange={(e) => setFullName(e.target.value)}
    placeholder="e.g. Alex Morgan"
    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-10 pr-3 py-2.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-rose-500"
  />
                </div>
              </div>

              {
    /* Username */
  }
              <div>
                <label className="text-xs font-semibold text-zinc-300 block mb-1">
                  Username <span className="text-rose-400">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-zinc-500">@</span>
                  <input
    type="text"
    required
    value={username}
    onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9._]/g, ""))}
    placeholder="alex_creator"
    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-8 pr-3 py-2.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-rose-500"
  />
                </div>
              </div>

              {
    /* Email Address */
  }
              <div>
                <label className="text-xs font-semibold text-zinc-300 block mb-1">
                  Email Address <span className="text-rose-400">*</span>
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                  <input
    type="email"
    required
    value={email}
    onChange={(e) => setEmail(e.target.value)}
    placeholder="you@gmail.com"
    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-10 pr-3 py-2.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-rose-500"
  />
                </div>
                <span className="text-[10px] text-zinc-400 mt-1 block">
                  A secure 6-digit OTP code will be sent to your email for verification.
                </span>
              </div>

              {
    /* Address Information Field */
  }
              <div>
                <label className="text-xs font-semibold text-zinc-300 block mb-1">
                  Address / Location <span className="text-zinc-500 font-normal">(Optional)</span>
                </label>
                <div className="relative">
                  <MapPin className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                  <input
    type="text"
    value={address}
    onChange={(e) => setAddress(e.target.value)}
    placeholder="e.g. San Francisco, California, USA"
    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-10 pr-3 py-2.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-rose-500"
  />
                </div>
              </div>

              <div className="pt-2">
                <button
    type="submit"
    disabled={isLoading}
    className="w-full py-3 rounded-xl bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-500 hover:to-amber-500 text-white font-bold text-xs shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
  >
                  {isLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <>
                      <span>Send Registration Code</span>
                      <ArrowRight className="w-4 h-4" />
                    </>}
                </button>
              </div>

              <div className="text-center pt-2">
                <p className="text-xs text-zinc-500">
                  Already have a Pixora profile?{" "}
                  <button
    type="button"
    onClick={() => {
      setMode("login");
      setErrorMsg(null);
      setInfoMsg(null);
    }}
    className="text-rose-400 font-bold hover:underline cursor-pointer"
  >
                    Log in here
                  </button>
                </p>
              </div>
            </form>)}

        {
    /* STEP 2: 6-Digit OTP Input */
  }
        {step === "otp" && <form onSubmit={handleCompleteAuth} className="space-y-6">
            <div className="space-y-2 text-center">
              <label className="text-xs font-semibold text-zinc-300 block">
                Enter 6-Digit Code
              </label>
              <p className="text-[11px] text-zinc-400">
                Code dispatched to <span className="text-zinc-200 font-medium">{email}</span>
              </p>

              {
    /* 6 Digit Inputs */
  }
              <div className="flex items-center justify-center gap-2 sm:gap-2.5 pt-3" onPaste={handlePasteOtp}>
                {otp.map((digit, idx) => <input
    key={idx}
    ref={(el) => {
      otpInputsRef.current[idx] = el;
    }}
    type="text"
    inputMode="numeric"
    pattern="[0-9]*"
    maxLength={1}
    value={digit}
    onChange={(e) => handleOtpChange(idx, e.target.value)}
    onKeyDown={(e) => handleOtpKeyDown(idx, e)}
    onPaste={handlePasteOtp}
    className="w-11 h-12 text-center font-mono font-bold text-lg rounded-xl bg-zinc-900 border border-zinc-800 text-white focus:outline-none focus:border-rose-500 focus:ring-1 focus:ring-rose-500 transition-all shadow-inner"
  />)}
              </div>

              <div className="flex items-center justify-center gap-2 text-[11px] text-zinc-400 pt-3">
                <span>Didn't receive the code?</span>
                <button
    type="button"
    onClick={handleResendOtp}
    disabled={isLoading}
    className="font-bold text-rose-400 hover:underline flex items-center gap-1 cursor-pointer disabled:opacity-50"
  >
                  <RefreshCw className="w-3 h-3" /> Resend Code
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <button
    type="submit"
    disabled={isLoading || otp.join("").trim().length !== 6}
    className="w-full py-3 rounded-xl bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-500 hover:to-amber-500 text-white font-bold text-xs shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
  >
                {isLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>Verify & Authenticate</span>
                  </>}
              </button>

              <button
    type="button"
    onClick={() => setStep("details")}
    className="w-full py-2 text-zinc-400 hover:text-white text-xs font-semibold transition-colors cursor-pointer"
  >
                ← Back to details
              </button>
            </div>
          </form>}
      </div>
    </div>;
};
export {
  RegisterModal
};

import { useState } from "react";
import { loginUser, registerUser, setAuthToken } from "../api";
import { useLang } from "../LanguageContext";

export default function AuthModal({ initialMode = "login", onClose, onSuccess }) {
  const { t } = useLang();
  const [mode, setMode] = useState(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const isRegister = mode === "register";

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = isRegister
        ? await registerUser({ name, email, password })
        : await loginUser({ email, password });
      setAuthToken(data.access_token);
      onSuccess(data.user);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between bg-navy px-5 py-4 text-white">
          <div>
            <h2 className="text-base font-bold">
              {isRegister ? t("auth.modalRegisterTitle") : t("auth.modalLoginTitle")}
            </h2>
            <p className="text-xs text-blue-100">{t("auth.subtitle")}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-sm text-blue-100 hover:bg-white/15 hover:text-white"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {error && (
            <div className="rounded-xl bg-red-50 px-3.5 py-2.5 text-xs text-red-700">{error}</div>
          )}

          {isRegister && (
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-gray-700">{t("auth.name")}</span>
              <input
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-gray-300 px-3.5 py-2 text-sm focus:border-navy focus:outline-none"
              />
            </label>
          )}

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-gray-700">{t("auth.email")}</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-gray-300 px-3.5 py-2 text-sm focus:border-navy focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-gray-700">{t("auth.password")}</span>
            <input
              type="password"
              required
              minLength={isRegister ? 6 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-gray-300 px-3.5 py-2 text-sm focus:border-navy focus:outline-none"
            />
          </label>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-saffron py-2.5 text-sm font-bold text-white transition hover:bg-saffron-dark disabled:opacity-60"
          >
            {loading
              ? t("auth.submitting")
              : isRegister
                ? t("auth.submitRegister")
                : t("auth.submitLogin")}
          </button>

          <div className="text-center">
            <button
              type="button"
              onClick={() => {
                setMode(isRegister ? "login" : "register");
                setError("");
              }}
              className="text-xs font-medium text-navy hover:underline"
            >
              {isRegister ? t("auth.switchToLogin") : t("auth.switchToRegister")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

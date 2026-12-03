import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Lock, MailCheck, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatPhoneMZ } from '../lib/validation';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onAuthenticated?: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  onClose,
  onAuthenticated,
}) => {
  const {
    currentUser,
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    resendVerificationEmail,
    refreshAuthUser,
  } = useStore();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [documentId, setDocumentId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!open) return null;

  const handleGoogle = async () => {
    setErrorMsg('');
    setSubmitting(true);
    try {
      await signInWithGoogle();
      onClose();
      onAuthenticated?.();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Falha ao autenticar com Google.';
      if (message.includes('popup-closed-by-user')) {
        setErrorMsg('Janela de login fechada antes da conclusão.');
      } else {
        setErrorMsg('Não foi possível entrar com Google. Tente novamente.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await signInWithEmail(email, password);
        onClose();
        onAuthenticated?.();
      } else {
        if (name.trim().length < 2) {
          setErrorMsg('Informe seu nome completo.');
          setSubmitting(false);
          return;
        }
        if (password.length < 6) {
          setErrorMsg('A senha deve ter pelo menos 6 caracteres.');
          setSubmitting(false);
          return;
        }
        await registerWithEmail({
          name,
          email,
          password,
          phone,
          documentId,
        });
      }
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      if (code.includes('auth/operation-not-allowed')) {
        setErrorMsg(
          'O login por E-mail/Senha ainda não foi habilitado no Console do Firebase (Authentication > Sign-in method). Use "Continuar com Google" acima ou habilite E-mail/Senha no Firebase.'
        );
      } else if (code.includes('auth/invalid-credential') || code.includes('auth/wrong-password')) {
        setErrorMsg('E-mail ou senha incorretos.');
      } else if (code.includes('auth/email-already-in-use')) {
        setErrorMsg('Este e-mail já está cadastrado. Alterne para a aba Entrar.');
      } else if (code.includes('auth/weak-password')) {
        setErrorMsg('Use uma senha mais forte (mínimo 6 caracteres).');
      } else {
        setErrorMsg('Não foi possível concluir a autenticação. Verifique os dados.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (currentUser && !currentUser.emailVerified) {
    return (
      <div
        className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
        role="dialog"
        aria-modal="true"
        aria-label="Verificação de e-mail"
      >
        <div className="bg-white text-zinc-950 w-full max-w-md border border-zinc-200 p-6 sm:p-8">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <MailCheck className="w-5 h-5 text-zinc-950" />
              <h2 className="font-display text-xl font-bold">Confirme seu e-mail</h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-zinc-500 hover:text-zinc-950 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <p className="text-sm text-zinc-600 leading-relaxed mb-6">
            Enviamos um link de confirmação para{' '}
            <strong className="text-zinc-950">{currentUser.email}</strong>. Clique no
            link enviado e depois pressione o botão abaixo para liberar suas compras.
          </p>
          <div className="space-y-3">
            <button
              type="button"
              onClick={async () => {
                await refreshAuthUser();
                onAuthenticated?.();
              }}
              className="w-full py-3 bg-zinc-950 text-white text-sm font-semibold hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              Já verifiquei meu e-mail
            </button>
            <button
              type="button"
              onClick={() => void resendVerificationEmail()}
              className="w-full py-3 border border-zinc-300 text-zinc-950 text-xs font-semibold hover:border-zinc-950 transition-colors cursor-pointer"
            >
              Reenviar link de verificação
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Acesso à conta Oficina auto Scanner"
    >
      <div className="bg-white text-zinc-950 w-full max-w-md max-h-[94dvh] flex flex-col border border-zinc-200 my-auto overflow-hidden">
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-zinc-200 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-zinc-950" />
            <h2 className="font-display text-lg font-bold tracking-tight">
              Acesso à Plataforma
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de acesso"
            className="p-1.5 text-zinc-500 hover:text-zinc-950 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-7 space-y-5 sm:space-y-6 overflow-y-auto flex-1">
          <div>
            <button
              type="button"
              disabled={submitting}
              onClick={handleGoogle}
              className="w-full py-3 px-4 bg-zinc-950 text-white text-sm font-semibold hover:bg-zinc-800 transition-colors flex items-center justify-center gap-3 cursor-pointer disabled:opacity-50"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
                />
              </svg>
              <span>Continuar com Google (Login / Cadastro)</span>
            </button>
            <p className="text-[11px] text-zinc-500 text-center mt-2">
              Entre ou crie sua conta de cliente para acompanhar produtos e atendimento pelo WhatsApp.
            </p>
          </div>

          <div className="relative flex items-center justify-center">
            <div className="border-t border-zinc-200 w-full" />
            <span className="bg-white px-3 text-xs text-zinc-400 uppercase tracking-wider shrink-0">
              ou via e-mail
            </span>
          </div>

          <div className="grid grid-cols-2 border border-zinc-200 bg-zinc-100 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMsg('');
              }}
              className={`py-2 text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-white text-zinc-950 shadow-xs'
                  : 'text-zinc-600 hover:text-zinc-950'
              }`}
            >
              Entrar
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setErrorMsg('');
              }}
              className={`py-2 text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'register'
                  ? 'bg-white text-zinc-950 shadow-xs'
                  : 'text-zinc-600 hover:text-zinc-950'
              }`}
            >
              Criar Conta
            </button>
          </div>

          {errorMsg && (
            <div className="p-3 border border-zinc-900 bg-zinc-100 text-xs text-zinc-900 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleEmailSubmit} className="space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Nome completo
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ex: António Macamo"
                    className="w-full px-3 py-2.5 text-sm border border-zinc-300 focus:outline-none focus:border-zinc-950"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">
                      Telefone (+258)
                    </label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(formatPhoneMZ(e.target.value))}
                      placeholder="+258 84 000 0000"
                      className="w-full px-3 py-2.5 text-sm border border-zinc-300 focus:outline-none focus:border-zinc-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">
                      NUIT ou BI
                    </label>
                    <input
                      type="text"
                      value={documentId}
                      onChange={(e) => setDocumentId(e.target.value.slice(0, 20))}
                      placeholder="100123456"
                      className="w-full px-3 py-2.5 text-sm border border-zinc-300 focus:outline-none focus:border-zinc-950"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                E-mail
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seu@email.com"
                className="w-full px-3 py-2.5 text-sm border border-zinc-300 focus:outline-none focus:border-zinc-950"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Senha
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mínimo 6 caracteres"
                className="w-full px-3 py-2.5 text-sm border border-zinc-300 focus:outline-none focus:border-zinc-950"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 border border-zinc-950 text-zinc-950 text-sm font-semibold hover:bg-zinc-950 hover:text-white transition-colors cursor-pointer disabled:opacity-50"
            >
              {submitting
                ? 'Processando...'
                : mode === 'login'
                  ? 'Entrar com E-mail'
                  : 'Cadastrar Nova Conta'}
            </button>
          </form>

          <div className="flex items-center gap-2 text-[11px] text-zinc-500 pt-2 border-t border-zinc-100">
            <CheckCircle2 className="w-3.5 h-3.5 text-zinc-700 shrink-0" />
            <span>
              Cadastro de cliente para ver equipamentos, peças e ser direcionado ao nosso WhatsApp.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

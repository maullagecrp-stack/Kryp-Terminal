import React, { useState, useEffect, useRef } from 'react';
import { ShieldCheck, Lock, Eye, EyeOff, KeyRound, AlertCircle } from 'lucide-react';
import {
  setupMasterPassword,
  verifyMasterPassword,
  setSessionPassword,
} from '../lib/cryptoStorage';

interface MasterPasswordModalProps {
  isOpen: boolean;
  mode: 'set' | 'unlock';
  title?: string;
  description?: string;
  onSuccess: (masterPassword: string) => void;
  onCancel: () => void;
}

export default function MasterPasswordModal({
  isOpen,
  mode,
  title,
  description,
  onSuccess,
  onCancel,
}: MasterPasswordModalProps) {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setPassword('');
      setConfirmPassword('');
      setError(null);
      setIsSubmitting(false);
      setShowPassword(false);
      setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
    }
  }, [isOpen, mode]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isOpen && e.key === 'Escape') {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!password.trim()) {
      setError('Informe a senha mestre.');
      return;
    }

    if (mode === 'set') {
      if (password.length < 6) {
        setError('A senha mestre deve conter no mínimo 6 caracteres.');
        return;
      }
      if (password !== confirmPassword) {
        setError('A confirmação da senha não confere.');
        return;
      }

      setIsSubmitting(true);
      try {
        await setupMasterPassword(password.trim());
        onSuccess(password.trim());
      } catch (err: any) {
        setError(err?.message || 'Falha ao configurar senha mestre.');
      } finally {
        setIsSubmitting(false);
      }
    } else {
      setIsSubmitting(true);
      try {
        const isValid = await verifyMasterPassword(password.trim());
        if (!isValid) {
          setError('Senha mestre incorreta.');
          setIsSubmitting(false);
          return;
        }
        setSessionPassword(password.trim());
        onSuccess(password.trim());
      } catch (err: any) {
        setError(err?.message || 'Erro ao validar senha mestre.');
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4 animate-fade-in">
      <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-xl max-w-md w-full p-4 sm:p-5 shadow-2xl space-y-3 font-sans">
        
        {/* Cabeçalho */}
        <div className="flex items-start gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[var(--accent-info-soft)] text-[var(--accent-info)] flex items-center justify-center shrink-0 mt-0.5">
            {mode === 'set' ? <KeyRound className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
          </div>
          <div>
            <h3 className="text-sm font-normal text-[var(--text-main)]">
              {title || (mode === 'set' ? 'Definir Senha Mestre' : 'Desbloquear Credenciais')}
            </h3>
            <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-relaxed">
              {description ||
                (mode === 'set'
                  ? 'Criptografa suas chaves de API com AES-GCM 256. A senha nunca sai do seu navegador.'
                  : 'Informe sua senha mestre para autorizar o uso das credenciais nesta sessão.')}
            </p>
          </div>
        </div>

        {/* Mensagem de Erro */}
        {error && (
          <div className="flex items-center gap-2 p-2.5 rounded-lg bg-[var(--accent-destructive-soft)] border border-[var(--accent-destructive)]/30 text-[var(--accent-destructive)] text-xs">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Formulário */}
        <form onSubmit={handleSubmit} className="space-y-2.5">
          <div className="space-y-1">
            <label className="text-[11px] font-normal text-[var(--text-main)] uppercase tracking-wider block">
              {mode === 'set' ? 'Nova Senha Mestre' : 'Senha Mestre'}
            </label>
            <div className="relative">
              <input
                ref={inputRef}
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="input-padrao pr-10"
                disabled={isSubmitting}
                autoComplete={mode === 'set' ? 'new-password' : 'current-password'}
              />
              <button
                type="button"
                onClick={() => setShowPassword((p) => !p)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-main)] p-1 cursor-pointer transition-colors"
                title={showPassword ? 'Ocultar' : 'Exibir'}
                tabIndex={-1}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {mode === 'set' && (
            <div className="space-y-1">
              <label className="text-[11px] font-normal text-[var(--text-main)] uppercase tracking-wider block">
                Confirmar Senha
              </label>
              <input
                type={showPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className="input-padrao"
                disabled={isSubmitting}
                autoComplete="new-password"
              />
            </div>
          )}

          <div className="flex items-center gap-1.5 text-[10px] text-[var(--text-subtle)] pt-1">
            <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent-info)] shrink-0" />
            <span>PBKDF2 (SHA-256, 310k iterações) • AES-GCM 256 bits</span>
          </div>

          {/* Botões de Ação */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-color)]">
            <button
              type="button"
              onClick={onCancel}
              disabled={isSubmitting}
              className="btn-secondary text-xs"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="btn-primary text-xs flex items-center gap-1.5"
            >
              {isSubmitting ? (
                <span>Processando...</span>
              ) : mode === 'set' ? (
                <>
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Salvar e Criptografar</span>
                </>
              ) : (
                <>
                  <Lock className="w-3.5 h-3.5" />
                  <span>Desbloquear</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

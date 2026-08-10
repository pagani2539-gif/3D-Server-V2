import { useRef, useState } from 'react';
import { useLanguage } from '../lib/i18n';
import { storeAuthToken } from '../lib/authSession';
import AppIcon from './AppIcon';
import styles from '../styles/LoginFormV2.module.css';

export default function LoginFormV2({ onAuthenticated }) {
  const { t } = useLanguage();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [requestError, setRequestError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const usernameRef = useRef(null);
  const passwordRef = useRef(null);

  function clearError(field) {
    setFieldErrors((current) => ({ ...current, [field]: '' }));
    setRequestError(null);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const nextErrors = {};
    if (!username.trim()) nextErrors.username = t('login.usernameRequired');
    if (!password) nextErrors.password = t('login.passwordRequired');
    if (Object.keys(nextErrors).length) {
      setFieldErrors(nextErrors);
      setRequestError(null);
      (nextErrors.username ? usernameRef : passwordRef).current?.focus();
      return;
    }

    setFieldErrors({});
    setRequestError(null);
    setIsSubmitting(true);
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 12000);
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || '/backend';
      const headers = { 'Content-Type': 'application/json' };
      const response = await fetch(`${apiUrl}/auth/signIn`, { method: 'POST', headers, body: JSON.stringify({ username: username.trim(), password }), signal: controller.signal });
      const payload = await response.json().catch(() => ({}));
      const token = payload?.data?.token;
      if (!response.ok || !token) {
        const kind = response.status === 401 ? 'invalid' : response.status === 429 ? 'rateLimit' : 'unavailable';
        setRequestError({ kind, message: t(`login.${kind}`) });
        if (kind === 'invalid') {
          setPassword('');
          window.requestAnimationFrame(() => passwordRef.current?.focus());
        }
        return;
      }
      storeAuthToken(token, remember);
      onAuthenticated(token);
    } catch (error) {
      const kind = error?.name === 'AbortError' ? 'timeout' : 'unavailable';
      setRequestError({ kind, message: t(`login.${kind}`) });
    } finally {
      window.clearTimeout(timeout);
      setIsSubmitting(false);
    }
  }

  return (
    <section className={styles.loginCard} aria-labelledby="login-title">
      <div className={styles.loginHeader}><img src="/favicon.png" alt={t('login.logoAlt')} className={styles.loginMark} /><div><p className={styles.eyebrow}>{t('login.eyebrow')}</p><h1 id="login-title">{t('login.title')}</h1><p>{t('login.subtitle')}</p></div></div>
      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <div className={styles.field}><label htmlFor="username">{t('login.username')}</label><input ref={usernameRef} id="username" type="text" value={username} onChange={(event) => { setUsername(event.target.value); clearError('username'); }} placeholder={t('login.usernamePlaceholder')} autoComplete="username" autoCapitalize="none" spellCheck="false" required disabled={isSubmitting} aria-invalid={Boolean(fieldErrors.username || requestError?.kind === 'invalid')} aria-describedby={fieldErrors.username ? 'username-error' : requestError ? 'login-error' : undefined} />{fieldErrors.username && <span id="username-error" className={styles.fieldError}>{fieldErrors.username}</span>}</div>
        <div className={styles.field}><label htmlFor="password">{t('login.password')}</label><div className={styles.passwordField}><input ref={passwordRef} id="password" type={showPassword ? 'text' : 'password'} value={password} onChange={(event) => { setPassword(event.target.value); clearError('password'); }} placeholder={t('login.passwordPlaceholder')} autoComplete="current-password" required disabled={isSubmitting} aria-invalid={Boolean(fieldErrors.password || requestError?.kind === 'invalid')} aria-describedby={fieldErrors.password ? 'password-error' : requestError ? 'login-error' : undefined} /><button type="button" className={styles.passwordToggle} onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? t('login.hidePassword') : t('login.showPassword')} disabled={isSubmitting}><AppIcon name={showPassword ? 'eyeOff' : 'eye'} size={16}/><span>{showPassword ? t('login.hidePassword') : t('login.showPassword')}</span></button></div>{fieldErrors.password && <span id="password-error" className={styles.fieldError}>{fieldErrors.password}</span>}</div>
        {requestError && <div id="login-error" className={styles.error} role="alert"><AppIcon name="alertTriangle" size={15}/><span>{requestError.message}</span></div>}
        <div className={styles.formMeta}><label className={styles.remember}><input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} disabled={isSubmitting} /><span><b>{t('login.remember')}</b><small>{t('login.rememberHint')}</small></span></label></div>
        <button type="submit" className={styles.submit} disabled={isSubmitting} aria-busy={isSubmitting}>{isSubmitting ? t('login.authenticating') : requestError && ['timeout', 'unavailable'].includes(requestError.kind) ? t('login.retry') : t('login.submit')}<AppIcon name="login" size={16}/></button>
      </form>
      <p className={styles.secureNote}><AppIcon name="lock" size={13}/><span>{t('login.secure')}</span></p>
    </section>
  );
}

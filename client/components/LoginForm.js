import { useState } from 'react';
import styles from '../styles/LoginForm.module.css';

export default function LoginForm({ lang = 'th' }) {
  const [showPassword, setShowPassword] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const texts = {
    th: {
      title: 'ยินดีต้อนรับ',
      subtitle: 'เข้าสู่ระบบ 3D Vehicle Scanner System',
      username: 'ชื่อผู้ใช้งาน',
      password: 'รหัสผ่าน',
      remember: 'จดจำฉันไว้ในระบบ',
      forgot: 'ลืมรหัสผ่าน?',
      signIn: 'เข้าสู่ระบบ',
      or: 'หรือ',
      sso: 'เข้าสู่ระบบด้วย SSO',
      error: 'กรุณากรอกชื่อผู้ใช้งานและรหัสผ่าน',
    },
    en: {
      title: 'Welcome',
      subtitle: 'Sign in to 3D Vehicle Scanner System',
      username: 'Username',
      password: 'Password',
      remember: 'Remember me',
      forgot: 'Forgot password?',
      signIn: 'Sign In',
      or: 'or',
      sso: 'Sign in with SSO',
      error: 'Please enter username and password',
    },
  };
  const t = texts[lang];

  function handleSubmit(e) {
    e.preventDefault();
    if (!username.trim() || !password.trim()) {
      setError(t.error);
      return;
    }
    setError('');
    // TODO: call API here
    alert(`${t.signIn}: ${username}`);
  }

  return (
    <section className={styles.panelLeft}>
      <div className={styles.loginPanel}>
        <h1 className={styles.title}>{t.title}</h1>
        <p className={styles.subtitle}>{t.subtitle}</p>

        <form className={styles.loginForm} onSubmit={handleSubmit} autoComplete="off">
          {/* Username Input */}
          <div className={styles.inputGroup}>
            <label htmlFor="username">{t.username}</label>
            <input
              id="username"
              type="text"
              placeholder={t.username}
              value={username}
              onChange={e => setUsername(e.target.value)}
              autoComplete="username"
              required
            />
          </div>

          {/* Password Input */}
          <div className={styles.inputGroup}>
            <label htmlFor="password">{t.password}</label>
            <div className={styles.passwordContainer}>
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                placeholder={t.password}
                value={password}
                onChange={e => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                className={styles.toggleBtn}
                onClick={() => setShowPassword(s => !s)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? '🙈' : '👁️'}
              </button>
            </div>
          </div>

          {/* Error message */}
          {error && <div className={styles.error}>{error}</div>}

          {/* Actions: Remember Me & Forgot Password */}
          <div className={styles.actions}>
            <label className={styles.checkbox}>
              <input type="checkbox" defaultChecked />
              <span>{t.remember}</span>
            </label>
            <a href="#" className={styles.forgotLink}>{t.forgot}</a>
          </div>

          {/* Submit Button */}
          <button type="submit" className={styles.btnPrimary}>
            {t.signIn}
          </button>
        </form>
      </div>
    </section>
  );
}
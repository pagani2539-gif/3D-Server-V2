/**
 * 3D Vehicle Scanner System - Main Page
 * 
 * หน้าแรกของระบบตรวจวัดยานพาหนะ 3 มิติ สำหรับกรมทางหลวง
 * ประกอบด้วยโครงสร้าง 3 columns:
 * - Column 1 (ซ้าย): ฟอร์มล็อกอิน (LoginForm Component)
 * - Column 2 (กลาง): ส่วนเนื้อหาหลักและคุณสมบัติของระบบ
 * - Column 3 (ขวา): แพนเนลแสดงข้อมูลพื้นหลังและสถิติ
 * 
 * ฟีเจอร์:
 * - สนับสนุน 2 ภาษา: ไทย (TH) และ อังกฤษ (EN)
 * - Glassmorphic Design ด้วย backdrop filter
 * - Responsive Layout สำหรับทุกขนาด screen
 */

import { useState } from 'react';
import LoginFormV2 from '../components/LoginFormV2';
import AppShell from '../components/AppShell';
import { LanguageSwitch, useLanguage } from '../lib/i18n';
import loginStyles from '../styles/LoginPage.module.css';

function LegacyHome() {
  // State สำหรับเก็บภาษาปัจจุบัน: 'th' สำหรับไทย, 'en' สำหรับอังกฤษ
  const [lang, setLang] = useState('th');

  return (
    <main className={styles.container}>
      <div className={styles.brandLogo}>
        <div className={styles.logoShield}>DH</div>
        <div className={styles.logoText}>
          <p>กรมทางหลวง</p>
          <span>DEPARTMENT OF HIGHWAYS</span>
        </div>
      </div>
      {/* 
        ===== ปุ่มเลือกภาษา TH/EN =====
        ตำแหน่ง: มุมบนขวา (top-right corner)
        ฟังก์ชัน: สลับระหว่างภาษาไทย (th) และ อังกฤษ (en)
        Active state: ปุ่มที่เลือกจะมีพื้นหลังเหลืองทอง (#ffbe2a)
      */}
      <div className={styles.langSwitch}>
        <button
          className={`${styles.langBtn} ${lang === 'th' ? styles.active : ''}`}
          onClick={() => setLang('th')}
        >
          TH
        </button>
        <button
          className={`${styles.langBtn} ${lang === 'en' ? styles.active : ''}`}
          onClick={() => setLang('en')}
        >
          EN
        </button>
      </div>

      {/* 
        ===== โครงสร้าง 3 คอลัมน์ =====
        Column 1 (Left, 280-360px): LoginForm - ฟอร์มล็อกอิน
        Column 2 (Center, 360px+): Hero & Features - ข้อมูลระบบและคุณสมบัติ
        Column 3 (Right, 240-320px): Background & Stats - แพนเนลข้อมูลพื้นหลัง
        gap: 24px
      */}
      <div className={styles.pageGrid}>
        {/* Column 1: ฟอร์มล็อกอิน */}
        <LoginForm lang={lang} />
        {/* Column 2: เนื้อหาหลัก - Hero section และ Feature cards */}
        <section className={styles.panelRight}>
          {/* หัวข้อหลัก (Hero Section) */}
          <div className={styles.heroCopy}>
            {/* แท็กเล็ก - แสดงหมวดหมู่ของระบบ */}
            <span className={styles.heroTag}>
              {lang === 'th' ? 'ระบบตรวจวัดขนาดยานพาหนะ 3 มิติ' : '3D Vehicle Measurement System'}
            </span>
            {/* ชื่อระบบหลัก */}
            <h2 className={styles.heroTitle}>3D VEHICLE<br />SCANNER SYSTEM</h2>
            {/* คำอธิบายระบบ */}
            <p className={styles.heroText}>
              {lang === 'th'
                ? 'ระบบตรวจวัดขนาดยานพาหนะด้วยเทคโนโลยี 3 มิติ เพื่อการบริหารจัดการโครงข่ายทางหลวงอย่างมีประสิทธิภาพ'
                : 'A 3D vehicle measurement system for efficient highway network management.'}
            </p>
          </div>

          {/* กริดการแสดงคุณสมบัติ (Feature Cards) - 5 คุณสมบัติหลัก */}
          <div className={styles.featureGrid}>
            <div className={styles.featureCard}>
              <span className={styles.featureIcon}>📷</span>
              <p>{lang === 'th' ? 'ตรวจจับยานพาหนะแบบ Real-time' : 'Real-time vehicle detection'}</p>
            </div>
            <div className={styles.featureCard}>
              <span className={styles.featureIcon}>📏</span>
              <p>{lang === 'th' ? 'วัดขนาด 3 มิติ แม่นยำ รวดเร็ว' : 'Accurate 3D measurement'}</p>
            </div>
            <div className={styles.featureCard}>
              <span className={styles.featureIcon}>☁️</span>
              <p>{lang === 'th' ? 'จัดเก็บข้อมูลอย่างปลอดภัย' : 'Secure data storage'}</p>
            </div>
            <div className={styles.featureCard}>
              <span className={styles.featureIcon}>📊</span>
              <p>{lang === 'th' ? 'รายงานและวิเคราะห์ครบถ้วน' : 'Complete reporting & analytics'}</p>
            </div>
            <div className={styles.featureCard}>
              <span className={styles.featureIcon}>🛡️</span>
              <p>{lang === 'th' ? 'มาตรฐานความปลอดภัยระดับสูง' : 'High standard security'}</p>
            </div>
          </div>
        </section>

        {/* Column 3: แพนเนลข้อมูลพื้นหลัง */}
        <section className={styles.panelBg}>
          {/* การ์ดแสดงภาพพื้นหลัง */}
          <div className={styles.bgCard}>
            {/* พื้นที่สำหรับรูปภาพ */}
            <div className={styles.bgImage}></div>
            {/* ข้อมูลคำบรรยาย */}
            <div className={styles.bgInfo}>
              <p className={styles.bgTitle}>
                {lang === 'th' ? 'แบ็กกราวด์ระบบ' : 'Background System'}
              </p>
              <p className={styles.bgDescription}>
                {lang === 'th' ? 'ภาพรวมข้อมูลการตรวจวัดยานพาหนะ' : 'Summary of vehicle scanning data'}
              </p>
            </div>
          </div>

          {/* แสดงข้อมูลสถิติการวัด 3 มิติ */}
          <div className={styles.bgStats}>
            <div className={styles.statItem}>
              <span className={styles.statLabel}>
                {lang === 'th' ? 'ความยาว (LENGTH)' : 'Length'}
              </span>
              <strong>12.45 m</strong>
            </div>
            <div className={styles.statItem}>
              <span className={styles.statLabel}>
                {lang === 'th' ? 'ความกว้าง (WIDTH)' : 'Width'}
              </span>
              <strong>2.55 m</strong>
            </div>
            <div className={styles.statItem}>
              <span className={styles.statLabel}>
                {lang === 'th' ? 'ความสูง (HEIGHT)' : 'Height'}
              </span>
              <strong>4.10 m</strong>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

function LoginPage({ onAuthenticated }) {
  const { t } = useLanguage();
  return (
    <main className={loginStyles.page}>
      <div className={loginStyles.topBar}><div className={loginStyles.brand}><span className={loginStyles.brandMark}>3D</span><div><strong>{t('brand.department')}</strong><span>{t('brand.system')}</span></div></div><LanguageSwitch /></div>
      <div className={loginStyles.loginLayout}>
        <section className={loginStyles.hero}><p className={loginStyles.eyebrow}>{t('login.eyebrow')}</p><h2>{t('brand.system')}</h2><p>{t('login.subtitle')}</p><div className={loginStyles.visual}><div className={loginStyles.scanLine} /><div className={loginStyles.vehicleOutline}><span /><span /><span /></div><div className={loginStyles.measureLabel}>L 12.45 m&nbsp; · &nbsp;W 2.55 m&nbsp; · &nbsp;H 4.10 m</div></div><div className={loginStyles.heroFooter}><span /><span /><span /></div></section>
        <LoginFormV2 onAuthenticated={onAuthenticated} />
      </div>
    </main>
  );
}

export default function HomeV2() {
  const [authenticated, setAuthenticated] = useState(false);
  const handleSignOut = () => { window.localStorage.removeItem('3d-scanner-token'); window.sessionStorage.removeItem('3d-scanner-token'); setAuthenticated(false); };
  return authenticated ? <AppShell token={window.localStorage.getItem('3d-scanner-token') || window.sessionStorage.getItem('3d-scanner-token')} onSignOut={handleSignOut} /> : <LoginPage onAuthenticated={() => setAuthenticated(true)} />;
}

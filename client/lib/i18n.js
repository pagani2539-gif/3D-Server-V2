import { useCallback, useContext, useEffect, useMemo, useState, createContext } from 'react';

const translations = {
  th: {
    brand: { department: 'กรมทางหลวง', system: '3D Vehicle Scanner System' },
    common: {
      thai: 'ไทย', english: 'EN', online: 'ออนไลน์', offline: 'ออฟไลน์',
      loading: 'กำลังโหลด…', signIn: 'เข้าสู่ระบบ', signOut: 'ออกจากระบบ',
      close: 'ปิด', language: 'ภาษา', today: 'วันนี้', viewAll: 'ดูทั้งหมด', refresh: 'รีเฟรช',
      noData: 'ยังไม่มีข้อมูลในช่วงเวลานี้', dataError: 'โหลดข้อมูลไม่สำเร็จ', lastUpdated: 'อัปเดตล่าสุด', retry: 'ลองใหม่',
    },
    login: {
      eyebrow: 'ศูนย์ปฏิบัติการตรวจวัดยานพาหนะ',
      title: 'ยินดีต้อนรับกลับ',
      subtitle: 'เข้าสู่ระบบเพื่อดูข้อมูลการตรวจวัดแบบเรียลไทม์',
      username: 'ชื่อผู้ใช้งาน', password: 'รหัสผ่าน',
      usernamePlaceholder: 'กรอกชื่อผู้ใช้งาน', passwordPlaceholder: 'กรอกรหัสผ่าน',
      remember: 'จดจำการเข้าสู่ระบบ', forgot: 'ลืมรหัสผ่าน?',
      submit: 'เข้าสู่ระบบ', authenticating: 'กำลังตรวจสอบ…',
      required: 'กรุณากรอกชื่อผู้ใช้งานและรหัสผ่าน',
      invalid: 'ชื่อผู้ใช้งานหรือรหัสผ่านไม่ถูกต้อง',
      unavailable: 'ไม่สามารถเชื่อมต่อระบบได้ กรุณาลองใหม่อีกครั้ง',
      secure: 'การเชื่อมต่อสำหรับเจ้าหน้าที่ที่ได้รับอนุญาตเท่านั้น',
    },
    dashboard: {
      eyebrow: 'ภาพรวมการปฏิบัติงาน', title: 'ศูนย์ควบคุมระบบ 3D',
      subtitle: 'ติดตามสถานีตรวจวัดและข้อมูลยานพาหนะในภาพรวม',
      activeStations: 'สถานีที่ใช้งาน', vehiclesToday: 'ยานพาหนะวันนี้',
      lanesOnline: 'ช่องทางออนไลน์', alerts: 'รายการแจ้งเตือน',
      latest: 'รายการล่าสุด', stationHealth: 'สถานะสถานี',
      live: 'กำลังทำงาน', monitor: 'ดูการตรวจวัด', transactions: 'รายการรถ 3D',
      reports: 'รายงาน', systemReady: 'ระบบพร้อมใช้งาน',
      liveTitle: 'ติดตามแบบเรียลไทม์', liveSubtitle: 'รายการตรวจวัดล่าสุดจากทุกสถานี',
    },
    nav: {
      overview: 'ภาพรวม', live: 'ติดตามแบบเรียลไทม์', transactions: 'รายการรถ 3D',
      reports: 'รายงาน', devices: 'สถานะอุปกรณ์', notifications: 'การแจ้งเตือน',
      administration: 'จัดการระบบ', settings: 'ตั้งค่า',
    },
    transactions: {
      eyebrow: 'ข้อมูลการตรวจวัด', title: 'รายการรถ 3D', subtitle: 'ค้นหาและตรวจสอบข้อมูลยานพาหนะจากทุกสถานี',
      startDate: 'วันที่เริ่มต้น', stopDate: 'วันที่สิ้นสุด', lane: 'Lane', allLanes: 'ทุก Lane', search: 'ค้นหา',
      resultCount: 'รายการ', plate: 'ทะเบียน', station: 'สถานี', type: 'ประเภทรถ', dimensions: 'ขนาด (m)', time: 'เวลา', status: 'ข้อมูล', complete: 'ครบถ้วน', incomplete: 'ไม่ครบ',
      detail: 'รายละเอียดรถ', vehicleId: 'Vehicle ID', province: 'จังหวัด', lpr: 'ภาพ LPR', pcd: 'ภาพ PCD / 3D', noImage: 'ไม่มีภาพที่เปิดดูได้', closeDetail: 'ปิดรายละเอียด',
    },
  },
  en: {
    brand: { department: 'DEPARTMENT OF HIGHWAYS', system: '3D Vehicle Scanner System' },
    common: {
      thai: 'ไทย', english: 'EN', online: 'Online', offline: 'Offline',
      loading: 'Loading…', signIn: 'Sign in', signOut: 'Sign out',
      close: 'Close', language: 'Language', today: 'Today', viewAll: 'View all', refresh: 'Refresh',
      noData: 'No data in this time range', dataError: 'Unable to load data', lastUpdated: 'Last updated', retry: 'Try again',
    },
    login: {
      eyebrow: 'Vehicle measurement operations center',
      title: 'Welcome back',
      subtitle: 'Sign in to monitor vehicle measurement data in real time',
      username: 'Username', password: 'Password',
      usernamePlaceholder: 'Enter your username', passwordPlaceholder: 'Enter your password',
      remember: 'Remember this device', forgot: 'Forgot password?',
      submit: 'Sign in', authenticating: 'Authenticating…',
      required: 'Enter your username and password',
      invalid: 'The username or password is incorrect',
      unavailable: 'The system is unavailable. Please try again.',
      secure: 'For authorized operations staff only',
    },
    dashboard: {
      eyebrow: 'Operations overview', title: '3D Operations Center',
      subtitle: 'Monitor measurement stations and vehicle data at a glance',
      activeStations: 'Active stations', vehiclesToday: 'Vehicles today',
      lanesOnline: 'Lanes online', alerts: 'Alerts',
      latest: 'Latest transactions', stationHealth: 'Station health',
      live: 'Live', monitor: 'Open monitor', transactions: '3D transactions',
      reports: 'Reports', systemReady: 'System ready',
      liveTitle: 'Live monitor', liveSubtitle: 'Latest measurement transactions from every station',
    },
    nav: {
      overview: 'Overview', live: 'Live monitor', transactions: '3D transactions',
      reports: 'Reports', devices: 'Device health', notifications: 'Notifications',
      administration: 'Administration', settings: 'Settings',
    },
    transactions: {
      eyebrow: 'Measurement data', title: '3D transactions', subtitle: 'Search and inspect vehicle data from every station',
      startDate: 'Start date', stopDate: 'End date', lane: 'Lane', allLanes: 'All lanes', search: 'Search',
      resultCount: 'results', plate: 'Plate', station: 'Station', type: 'Vehicle type', dimensions: 'Dimensions (m)', time: 'Time', status: 'Data', complete: 'Complete', incomplete: 'Incomplete',
      detail: 'Vehicle detail', vehicleId: 'Vehicle ID', province: 'Province', lpr: 'LPR image', pcd: 'PCD / 3D image', noImage: 'No viewable image', closeDetail: 'Close detail',
    },
  },
};

const LanguageContext = createContext(null);

function getInitialLanguage() {
  if (typeof window === 'undefined') return 'th';
  return window.localStorage.getItem('3d-scanner-language') || 'th';
}

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(getInitialLanguage);

  useEffect(() => {
    window.localStorage.setItem('3d-scanner-language', lang);
    document.documentElement.lang = lang;
  }, [lang]);

  const value = useMemo(() => {
    const dictionary = translations[lang];
    const t = (path) => path.split('.').reduce((result, key) => result?.[key], dictionary) || path;
    return { lang, setLang, t };
  }, [lang]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('useLanguage must be used inside LanguageProvider');
  return context;
}

export function LanguageSwitch() {
  const { lang, setLang, t } = useLanguage();
  const changeLanguage = useCallback((nextLanguage) => setLang(nextLanguage), [setLang]);

  return (
    <div className="language-switch" role="group" aria-label={t('common.language')}>
      <button type="button" className={lang === 'th' ? 'is-active' : ''} onClick={() => changeLanguage('th')} aria-pressed={lang === 'th'}>
        {t('common.thai')}
      </button>
      <button type="button" className={lang === 'en' ? 'is-active' : ''} onClick={() => changeLanguage('en')} aria-pressed={lang === 'en'}>
        {t('common.english')}
      </button>
    </div>
  );
}

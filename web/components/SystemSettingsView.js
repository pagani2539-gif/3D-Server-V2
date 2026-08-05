import { useEffect, useState } from 'react';
import { canRestartApi, fetchSystemSettings, REFERENCE_SYSTEM_CONFIG, removeDevice, restartApi, saveCentral, saveDevice, saveStation, validateDevices } from '../lib/settingsApi';
import { useLanguage } from '../lib/i18n';
import AppIcon from './AppIcon';
import { DesignButton, DesignField, PageHeader, StateMessage } from './DesignSystemPrimitives';
import styles from '../styles/SystemSettingsView.module.css';
import extra from '../styles/SystemSettingsExtras.module.css';
import configStyles from '../styles/OverviewConfig.module.css';

const emptyCentral = { type: 'central', name: 'central-1', url: '', username: '', password: '' };

const LEGACY_CLASS_OPTIONS = [
  ['0', 'ไม่จำแนก', 'Not classified'],
  ['1', 'รถจักรยานยนต์', 'Motorcycle'],
  ['2', 'รถยนต์', 'Car'],
  ['3', 'รถตู้', 'Van'],
  ['4', 'รถโดยสาร', 'Bus'],
  ['5', 'รถโค้ช', 'Coach'],
  ['6', 'รถบรรทุก', 'Truck'],
  ['7', 'รถบรรทุกพ่วง', 'Articulated truck'],
  ['8', 'รถหัวลาก', 'Semitruck'],
  ['9', 'คนเดินเท้า', 'Pedestrian'],
];

const DETAILED_CLASS_OPTIONS = [
  ['0', 'ไม่จำแนก'], ['1', 'คนเดินเท้า'], ['2', 'จักรยาน'], ['3', 'กลุ่มคนเดินเท้า'],
  ['100', 'รถจักรยานยนต์'], ['200', 'รถยนต์'], ['220', 'รถ SUV'], ['240', 'รถกระบะ'], ['250', 'รถยนต์ลากจูง'], ['270', 'รถ SUV ลากจูง'], ['290', 'รถกระบะลากจูง'],
  ['300', 'รถตู้'], ['350', 'รถตู้ลากจูง'], ['400', 'รถโดยสาร'], ['401', 'รถโค้ช'], ['402', 'รถโดยสารพ่วง'], ['403', 'รถโดยสารสองชั้น'], ['450', 'รถโดยสารลากจูง'], ['451', 'รถโค้ชลากจูง'], ['453', 'รถโดยสารสองชั้นลากจูง'],
  ['500', 'รถบรรทุก'], ['501', 'รถบรรทุกพ่วง'], ['502', 'รถหัวลาก'], ['510', 'รถแทรกเตอร์'], ['511', 'รถบรรทุกเต็มคัน'], ['512', 'รถบรรทุกเปล่า'], ['520', 'รถหัวลากเต็มคัน'], ['521', 'รถหัวลากเปล่า'], ['523', 'รถกึ่งพ่วง 20 ฟุตเต็มคัน'], ['524', 'รถกึ่งพ่วง 20 ฟุตเปล่า'], ['525', 'รถกึ่งพ่วง 40 ฟุตเต็มคัน'], ['526', 'รถกึ่งพ่วง 40 ฟุตเปล่า'], ['527', 'รถกึ่งพ่วง 40 ฟุตครึ่งคัน'], ['528', 'รถกึ่งพ่วง 40 ฟุตประเภทอื่น'],
];

const DIRECTION_OPTIONS = [
  ['', 'ไม่กำหนด', 'Unconfigured'],
  ['I', 'I — ขาเข้า', 'I — Inbound'],
  ['O', 'O — ขาออก', 'O — Outbound'],
];

function normalizeStringArray(value) {
  return Array.isArray(value) ? value.map((item) => String(item).trim()).filter(Boolean) : [];
}

function getLaneKey(device) {
  return `lane-${String(device?.lane ?? '')}`;
}

function Field({ label, help, children, required = false }) {
  return <DesignField label={label} hint={help} required={required}>{children}</DesignField>;
}

export default function SystemSettingsView({ token }) {
  const { t, lang } = useLanguage();
  const [devices, setDevices] = useState(REFERENCE_SYSTEM_CONFIG.devices);
  const [central, setCentral] = useState(emptyCentral);
  const [station, setStation] = useState({ code: REFERENCE_SYSTEM_CONFIG.station.code, name: REFERENCE_SYSTEM_CONFIG.station.name, ip: '' });
  const [status, setStatus] = useState({ loading: true, saving: '', error: '', success: '' });
  const [activeTab, setActiveTab] = useState('lanes');
  const [activeLaneKey, setActiveLaneKey] = useState('');
  const [hasChanges, setHasChanges] = useState(false);
  const [restartAllowed, setRestartAllowed] = useState(false);

  async function load(signal) {
    setStatus({ loading: true, saving: '', error: '', success: '' });
    try {
      const data = await fetchSystemSettings(token, signal);
      const nextDevices = data.devices.map((item) => ({ ...item }));
      setDevices(nextDevices);
      setActiveLaneKey((current) => current && nextDevices.some((device) => getLaneKey(device) === current) ? current : getLaneKey(nextDevices[0]));
      setCentral(data.central ? { ...data.central, password: '' } : emptyCentral);
      if (data.station) setStation({ ...data.station });
      setHasChanges(false);
      setStatus({ loading: false, saving: '', error: '', success: '' });
    } catch (error) {
      if (error.name !== 'AbortError') setStatus({ loading: false, saving: '', error: error.message, success: '' });
    }
  }

  useEffect(() => { const controller = new AbortController(); load(controller.signal); return () => controller.abort(); }, [token]);
  useEffect(() => { setRestartAllowed(canRestartApi(token)); }, [token]);

  function markChanged() {
    setHasChanges(true);
    setStatus((current) => ({ ...current, error: '', success: '' }));
  }

  function updateDevice(index, key, value) {
    setDevices((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, [key]: value } : item));
    markChanged();
  }

  function updateStation(key, value) {
    setStation((current) => ({ ...current, [key]: value }));
    markChanged();
  }

  function updateCentral(key, value) {
    setCentral((current) => ({ ...current, [key]: value }));
    markChanged();
  }

  function toggleDeviceArrayValue(index, key, value) {
    const device = devices[index];
    const current = normalizeStringArray(device?.[key]);
    const next = current.includes(value) ? current.filter((item) => item !== value) : [...current, value];
    updateDevice(index, key, next);
  }

  function updateDetailedCustomCodes(index, value) {
    const knownCodes = new Set(DETAILED_CLASS_OPTIONS.map(([code]) => code));
    const selectedKnown = normalizeStringArray(devices[index]?.detailed_class_code).filter((code) => knownCodes.has(code));
    const customCodes = String(value || '').split(',').map((code) => code.trim()).filter((code) => code && !knownCodes.has(code));
    updateDevice(index, 'detailed_class_code', [...new Set([...selectedKnown, ...customCodes])]);
  }

  async function handleDeviceSave(index) {
    const error = validateDevices(devices, index);
    if (error) { setStatus({ loading: false, saving: '', error, success: '' }); return; }
    setStatus({ loading: false, saving: `device-${index}`, error: '', success: '' });
    try { await saveDevice(token, devices[index]); await load(); setStatus({ loading: false, saving: '', error: '', success: `${t('settings.saved')} ${t('common.lane')} ${devices[index].lane}. ${t('settings.note')}` }); }
    catch (saveError) { setStatus({ loading: false, saving: '', error: saveError.message, success: '' }); }
  }

  async function handleDeviceSaveAndRestart(index) {
    const error = validateDevices(devices, index);
    if (error) { setStatus({ loading: false, saving: '', error, success: '' }); return; }
    if (!window.confirm(t('settings.confirmRestart'))) return;
    setStatus({ loading: false, saving: 'restart-api', error: '', success: '' });
    let saved = false;
    try {
      await saveDevice(token, devices[index]);
      saved = true;
      await restartApi(token);
      await load();
      setStatus({ loading: false, saving: '', error: '', success: t('settings.restartComplete') });
    } catch (restartError) {
      setStatus({
        loading: false,
        saving: '',
        error: saved ? `${t('settings.restartFailed')} ${restartError.message}` : restartError.message,
        success: '',
      });
    }
  }

  function addLane() {
    const last = devices.length ? devices[devices.length - 1] : REFERENCE_SYSTEM_CONFIG.devices[0];
    const nextLane = Math.max(0, ...devices.map((item) => Number(item.lane) || 0)) + 1;
    setDevices((current) => [...current, { lane: nextLane, sensorServer: last.sensorServer, sensorPort: last.sensorPort, cameraServer: last.cameraServer, overviewEnabled: false, overviewCameraServer: '', overviewSnapshotDelayMs: 0, pcdServer: last.pcdServer, class_id: [...(last.class_id || [])], detailed_class_code: [...(last.detailed_class_code || [])], expected_direction: last.expected_direction || '' }]);
    setActiveTab('lanes');
    setActiveLaneKey(`lane-${nextLane}`);
    setHasChanges(true);
    setStatus({ loading: false, saving: '', error: '', success: `${t('settings.addLane')} ${nextLane}. ${t('settings.validation')}` });
  }

  async function handleDeviceRemove(index) {
    const device = devices[index];
    if (!device._id) { setDevices((current) => current.filter((_, itemIndex) => itemIndex !== index)); return; }
    if (devices.filter((item) => item._id).length <= 1) { setStatus({ loading: false, saving: '', error: t('settings.minimumLane'), success: '' }); return; }
    if (!window.confirm(`${t('settings.confirmRemove')} ${t('common.lane')} ${device.lane}? ${t('settings.removeImpact')}`)) return;
    setStatus({ loading: false, saving: `remove-${index}`, error: '', success: '' });
    try { await removeDevice(token, device._id); await load(); setStatus({ loading: false, saving: '', error: '', success: `${t('settings.remove')} ${t('common.lane')} ${device.lane}. ${t('settings.removeImpact')}` }); }
    catch (removeError) { setStatus({ loading: false, saving: '', error: removeError.message, success: '' }); }
  }

  async function handleStationSave(event) {
    event.preventDefault();
    if (!window.confirm(t('settings.confirmStation'))) return;
    setStatus({ loading: false, saving: 'station', error: '', success: '' });
    try { await saveStation(token, station); await load(); setStatus({ loading: false, saving: '', error: '', success: t('settings.stationSaved') }); }
    catch (saveError) { setStatus({ loading: false, saving: '', error: saveError.message, success: '' }); }
  }

  async function handleCentralSave(event) {
    event.preventDefault();
    if (!window.confirm(t('settings.confirmCentral'))) return;
    setStatus({ loading: false, saving: 'central', error: '', success: '' });
    try { await saveCentral(token, central); await load(); setStatus({ loading: false, saving: '', error: '', success: t('settings.centralSaved') }); }
    catch (saveError) { setStatus({ loading: false, saving: '', error: saveError.message, success: '' }); }
  }

  function handleReload() {
    if (hasChanges && !window.confirm(t('settings.confirmReload'))) return;
    load();
  }

  useEffect(() => {
    function warnBeforeUnload(event) {
      if (!hasChanges) return;
      event.preventDefault();
      event.returnValue = '';
    }
    window.addEventListener('beforeunload', warnBeforeUnload);
    return () => window.removeEventListener('beforeunload', warnBeforeUnload);
  }, [hasChanges]);

  const selectedLaneIndex = Math.max(0, devices.findIndex((device) => getLaneKey(device) === activeLaneKey));
  const selectedDevice = devices[selectedLaneIndex];
  const device = selectedDevice;
  const index = selectedLaneIndex;

  return <section className={styles.page} aria-busy={status.loading}>
    <PageHeader className={styles.header} eyebrow={t('settings.eyebrow')} title={t('settings.title')} subtitle={t('settings.subtitle')} actions={<DesignButton variant="primary" icon="refresh" onClick={handleReload} disabled={status.loading} aria-busy={status.loading}>{status.loading ? t('common.loading') : t('settings.reload')}</DesignButton>} />
    {status.error && <StateMessage kind="error" icon="circleX" title={t('common.dataError')}>{status.error}</StateMessage>}
    {status.success && <StateMessage kind="success" icon="circleCheck" title={t('common.complete')}>{status.success}</StateMessage>}
    {status.loading && <div className={extra.loading} role="status" aria-live="polite"><AppIcon name="refresh" size={15}/>{t('settings.loadingSettings')}</div>}
    {hasChanges && <div className={extra.unsaved} role="status" aria-live="polite"><AppIcon name="alertTriangle" size={15}/><span>{t('settings.unsavedChanges')}</span></div>}

    <nav className={`${styles.tabs} ${extra.accessibleTabs}`} aria-label={t('settings.title')} role="tablist">
      <button id="settings-tab-lanes" type="button" role="tab" aria-controls="settings-panel-lanes" aria-selected={activeTab === 'lanes'} className={activeTab === 'lanes' ? styles.tabActive : ''} onClick={() => setActiveTab('lanes')}><AppIcon name="truck" size={16}/>{t('settings.laneManagement')}</button>
      <button id="settings-tab-station" type="button" role="tab" aria-controls="settings-panel-station" aria-selected={activeTab === 'station'} className={activeTab === 'station' ? styles.tabActive : ''} onClick={() => setActiveTab('station')}><AppIcon name="settings" size={16}/>{t('settings.stationInfo')}</button>
      <button id="settings-tab-central" type="button" role="tab" aria-controls="settings-panel-central" aria-selected={activeTab === 'central'} className={activeTab === 'central' ? styles.tabActive : ''} onClick={() => setActiveTab('central')}><AppIcon name="send" size={16}/>{t('settings.centralTitle')}</button>
    </nav>

    {activeTab === 'station' && <article id="settings-panel-station" className={styles.section} role="tabpanel" aria-labelledby="settings-tab-station"><div className={styles.sectionTitle}><div><span>{t('settings.stationIdentity')}</span><h2>{t('settings.stationInfo')}</h2><p>{t('settings.stationHelp')}</p></div><b className={styles.configured}>{t('settings.realValue')}</b></div>
      <form className={styles.formGrid} onSubmit={handleStationSave}>
        <div className={`${extra.formGroup} ${extra.compactGroup}`}>
          <div className={extra.groupHeading}><div><span>{t('settings.stationInfo')}</span><small>{t('settings.stationHelp')}</small></div></div>
        <Field required label={t('settings.stationCode')} help={t('settings.stationCodeHelp')}><input required value={station.code || ''} onChange={(e) => updateStation('code', e.target.value)}/></Field>
        <Field required label={t('settings.stationName')} help={t('settings.stationNameHelp')}><input required value={station.name || ''} onChange={(e) => updateStation('name', e.target.value)}/></Field>
        <Field label={t('settings.stationIp')} help={t('settings.stationIpHelp')}><input placeholder={t('settings.exampleIp')} value={station.ip || ''} onChange={(e) => updateStation('ip', e.target.value)}/></Field>
        <div className={extra.readOnlyReference}><span>{t('settings.ocrEngine')}</span><strong>{REFERENCE_SYSTEM_CONFIG.ocrServer}</strong><small>{t('settings.ocrHelp')}</small></div>
        </div>
        <div className={styles.actions}><DesignButton type="submit" variant="primary" icon="save" disabled={status.saving === 'station'} aria-busy={status.saving === 'station'}>{status.saving === 'station' ? t('settings.saving') : t('settings.saveStation')}</DesignButton></div>
      </form>
    </article>}

    {activeTab === 'central' && <article id="settings-panel-central" className={styles.section} role="tabpanel" aria-labelledby="settings-tab-central"><div className={styles.sectionTitle}><div><span>{t('settings.central')}</span><h2>{t('settings.centralTitle')}</h2><p>{t('settings.centralHelp')}</p></div><b className={central._id ? styles.configured : styles.missing}>{central._id ? t('settings.configured') : t('settings.missingConfig')}</b></div>
      {!central._id && <div className={styles.warning}><AppIcon name="alertTriangle" size={16}/><span>{t('settings.centralWarning')}</span></div>}
      <form className={styles.formGrid} onSubmit={handleCentralSave}>
        <div className={`${extra.formGroup} ${extra.compactGroup}`}>
          <div className={extra.groupHeading}><div><span>{t('settings.centralTitle')}</span><small>{t('settings.centralHelp')}</small></div></div>
        <Field label={t('settings.connectionName')} help={t('settings.connectionNameHelp')}><input value={central.name} onChange={(e) => updateCentral('name', e.target.value)}/></Field>
        <Field required label={t('settings.centralUrl')} help={t('settings.centralUrlHelp')}><input type="url" required placeholder="http://10.x.x.x:port/path" value={central.url} onChange={(e) => updateCentral('url', e.target.value)}/></Field>
        <Field label={t('settings.username')} help={t('settings.usernameHelp')}><input autoComplete="off" value={central.username} onChange={(e) => updateCentral('username', e.target.value)}/></Field>
        <Field label={t('settings.password')} help={t('settings.passwordHelp')}><input type="password" autoComplete="new-password" value={central.password} onChange={(e) => updateCentral('password', e.target.value)}/></Field>
        </div>
        <div className={styles.actions}><DesignButton type="submit" variant="primary" icon="save" disabled={status.saving === 'central'} aria-busy={status.saving === 'central'}>{status.saving === 'central' ? t('settings.saving') : t('settings.saveCentral')}</DesignButton></div>
      </form>
    </article>}

    {activeTab === 'lanes' && <div id="settings-panel-lanes" role="tabpanel" aria-labelledby="settings-tab-lanes">
    <div className={extra.listHeader}><div><span>{t('settings.laneManagement')}</span><h2>{t('settings.allLanes')} ({devices.length})</h2><p>{t('settings.laneManagementHelp')}</p></div><DesignButton variant="primary" icon="plus" onClick={addLane}>{t('settings.addLane')}</DesignButton></div>
    <div className={extra.lanePicker} role="group" aria-label={t('settings.allLanes')}>
      {devices.map((item) => <button type="button" key={getLaneKey(item)} className={getLaneKey(item) === getLaneKey(device) ? extra.lanePickerActive : ''} aria-pressed={getLaneKey(item) === getLaneKey(device)} onClick={() => setActiveLaneKey(getLaneKey(item))}><AppIcon name="lane" size={16}/><span>{t('common.lane')} {item.lane}</span><small><AppIcon name={item._id ? 'circleCheck' : 'alertTriangle'} size={12}/>{item._id ? t('settings.configured') : t('settings.missingConfig')}</small></button>)}
    </div>
    {selectedDevice && <article className={styles.section} role="tabpanel">
      <div className={styles.sectionTitle}><div><span>{t('settings.laneConfiguration')}</span><h2>{t('common.lane')} {device.lane}</h2><p>{t('settings.laneHelp')}</p></div><b className={styles.configured}>{t('settings.realValue')}</b></div>
      <div className={styles.formGrid}>
        <div className={extra.formGroup}>
          <div className={extra.groupHeading}><div><span>{t('settings.connectionGroup')}</span><small>{t('settings.connectionGroupHelp')}</small></div></div>
        <Field label={t('common.lane')} help={t('settings.laneHelp')}><input type="number" min="1" value={device.lane} onChange={(e) => updateDevice(index, 'lane', e.target.value)}/></Field>
        <Field label={t('settings.sensorIp')} help={t('settings.sensorIpHelp')}><input value={device.sensorServer} onChange={(e) => updateDevice(index, 'sensorServer', e.target.value)}/></Field>
        <Field label={t('settings.sensorPort')} help={t('settings.sensorPortHelp')}><input type="number" min="1" max="65535" value={device.sensorPort} onChange={(e) => updateDevice(index, 'sensorPort', e.target.value)}/></Field>
        </div>
        <div className={extra.formGroup}>
          <div className={extra.groupHeading}><div><span>{t('settings.sourceGroup')}</span><small>{t('settings.sourceGroupHelp')}</small></div></div>
        <Field label={t('settings.cameraUrl')} help={t('settings.cameraUrlHelp')}><input type="url" value={device.cameraServer} onChange={(e) => updateDevice(index, 'cameraServer', e.target.value)}/></Field>
        <label className={configStyles.toggleField}><span><input type="checkbox" checked={Boolean(device.overviewEnabled)} onChange={(e) => updateDevice(index, 'overviewEnabled', e.target.checked)}/> {t('settings.overviewSnapshot')}</span><small>{t('settings.overviewHelp')}</small></label>
        {device.overviewEnabled && <>
          <Field label={t('settings.overviewCameraUrl')} help={t('settings.overviewCameraHelp')}><input type="url" value={device.overviewCameraServer || ''} onChange={(e) => updateDevice(index, 'overviewCameraServer', e.target.value)}/></Field>
          <Field label={t('settings.overviewDelay')} help={t('settings.overviewDelayHelp')}><input type="number" min="0" max="10000" value={device.overviewSnapshotDelayMs || 0} onChange={(e) => updateDevice(index, 'overviewSnapshotDelayMs', e.target.value)}/></Field>
        </>}
        <Field label={t('settings.pcdUrl')} help={t('settings.pcdUrlHelp')}><input type="url" value={device.pcdServer} onChange={(e) => updateDevice(index, 'pcdServer', e.target.value)}/></Field>
        </div>
        <div className={extra.formGroup}>
          <div className={extra.groupHeading}><div><span>{t('settings.filterGroup')}</span><small>{t('settings.filterGroupHelp')}</small></div></div>
        <div className={extra.selectorGroup}>
          <div className={extra.selectorHeading}><div><span>{t('settings.classIds')}</span><small>{lang === 'th' ? 'เลือกได้มากกว่า 1 รายการ' : 'Select one or more values'}</small></div><strong>{normalizeStringArray(device.class_id).length}</strong></div>
          <div className={extra.optionGrid} role="group" aria-label={t('settings.classIds')}>
            {LEGACY_CLASS_OPTIONS.map(([value, labelTh, labelEn]) => {
              const selected = normalizeStringArray(device.class_id).includes(value);
              return <label className={`${extra.optionCard} ${selected ? extra.optionCardSelected : ''}`} key={value}><input type="checkbox" checked={selected} onChange={() => toggleDeviceArrayValue(index, 'class_id', value)} /><span><strong>{value}</strong><small>{lang === 'th' ? labelTh : labelEn}</small></span></label>;
            })}
          </div>
          <small className={extra.selectorHelp}>{t('settings.classIdsHelp')}</small>
        </div>
        </div>

        <details className={extra.advancedGroup}>
          <summary><span>{t('settings.advancedGroup')}</span><small>{t('settings.advancedGroupHelp')}</small></summary>
        <div className={extra.selectorGroup}>
          <div className={extra.selectorHeading}><div><span>{t('settings.detailedClassCode')}</span><small>{lang === 'th' ? 'เลือกได้มากกว่า 1 รายการ' : 'Select one or more values'}</small></div><strong>{normalizeStringArray(device.detailed_class_code).length}</strong></div>
          <div className={extra.optionGrid} role="group" aria-label={t('settings.detailedClassCode')}>
            {DETAILED_CLASS_OPTIONS.map(([value, label]) => {
              const selected = normalizeStringArray(device.detailed_class_code).includes(value);
              return <label className={`${extra.optionCard} ${selected ? extra.optionCardSelected : ''}`} key={value}><input type="checkbox" checked={selected} onChange={() => toggleDeviceArrayValue(index, 'detailed_class_code', value)} /><span><strong>{value}</strong><small>{label}</small></span></label>;
            })}
          </div>
          <label className={extra.customCodeField}><span>{lang === 'th' ? 'รหัสอื่นเพิ่มเติม' : 'Other codes'}</span><input value={normalizeStringArray(device.detailed_class_code).filter((code) => !DETAILED_CLASS_OPTIONS.some(([knownCode]) => knownCode === code)).join(', ')} placeholder={lang === 'th' ? 'เช่น 529, 530' : 'e.g. 529, 530'} onChange={(event) => updateDetailedCustomCodes(index, event.target.value)} /></label>
          <small className={extra.selectorHelp}>{t('settings.detailedClassCodeHelp')}</small>
        </div>

        <fieldset className={extra.selectorGroup}>
          <legend>{t('settings.expectedDirection')}</legend>
          <div className={extra.directionOptions}>
            {DIRECTION_OPTIONS.map(([value, labelTh, labelEn]) => <label className={`${extra.directionCard} ${String(device.expected_direction || '').toUpperCase() === value ? extra.directionCardSelected : ''}`} key={value}><input type="radio" name={`expected-direction-${device._id || index}`} value={value} checked={String(device.expected_direction || '').toUpperCase() === value} onChange={(event) => updateDevice(index, 'expected_direction', event.target.value)} /><span>{lang === 'th' ? labelTh : labelEn}</span></label>)}
          </div>
          {!DIRECTION_OPTIONS.some(([value]) => value === String(device.expected_direction || '').toUpperCase()) && <label className={extra.customDirection}><span>{lang === 'th' ? 'ค่าทิศทางอื่นที่บันทึกไว้' : 'Saved custom direction'}</span><input value={String(device.expected_direction || '')} onChange={(event) => updateDevice(index, 'expected_direction', event.target.value.trim().toUpperCase())} /></label>}
          <small className={extra.selectorHelp}>{t('settings.expectedDirectionHelp')}</small>
        </fieldset>
        </details>
        <div className={`${styles.actions} ${extra.multiActions}`}><DesignButton variant="danger" icon={device._id ? 'trash' : 'close'} onClick={() => handleDeviceRemove(index)} disabled={Boolean(status.saving)} aria-busy={status.saving === `remove-${index}`}>{device._id ? t('settings.remove') : t('settings.cancelLane')}</DesignButton><DesignButton variant="primary" icon="save" onClick={() => handleDeviceSave(index)} disabled={Boolean(status.saving)} aria-busy={status.saving === `device-${index}`}>{status.saving === `device-${index}` ? t('settings.saving') : `${t('settings.save')} ${t('common.lane')} ${device.lane}`}</DesignButton>{restartAllowed && <DesignButton icon="refresh" onClick={() => handleDeviceSaveAndRestart(index)} disabled={Boolean(status.saving)} aria-busy={status.saving === 'restart-api'} aria-describedby="restart-api-note">{status.saving === 'restart-api' ? t('settings.restartingApi') : t('settings.saveAndRestart')}</DesignButton>}</div>
      </div>
    </article>}
    <div id="restart-api-note" className={styles.restartNote}><AppIcon name="info" size={16}/><div><strong>{t('settings.noteTitle')}</strong><span>{t('settings.note')}</span>{restartAllowed && <span>{t('settings.restartHelp')}</span>}</div></div>
    </div>}
  </section>;
}

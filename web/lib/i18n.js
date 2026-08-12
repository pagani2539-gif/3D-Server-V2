import { useCallback, useContext, useEffect, useMemo, useState, createContext } from 'react';
import AppIcon from '../components/AppIcon';

const translations = {
  th: {
    brand: { department: 'กรมทางหลวง', system: 'ระบบตรวจวัดยานพาหนะ 3 มิติ' },
    common: {
      thai: 'ไทย', english: 'EN', online: 'ออนไลน์', offline: 'ออฟไลน์',
      loading: 'กำลังโหลด…', signIn: 'เข้าสู่ระบบ', signOut: 'ออกจากระบบ',
      close: 'ปิด', language: 'ภาษา', today: 'วันนี้', viewAll: 'ดูทั้งหมด', refresh: 'รีเฟรช', skipToContent: 'ข้ามไปยังเนื้อหาหลัก',
      noData: 'ยังไม่มีข้อมูลในช่วงเวลานี้', dataError: 'โหลดข้อมูลไม่สำเร็จ', updating: 'กำลังอัปเดตข้อมูล…', updateFailed: 'อัปเดตข้อมูลไม่สำเร็จ', updated: 'อัปเดตแล้ว', lastUpdated: 'อัปเดตล่าสุด', retry: 'ลองอีกครั้ง',
      printPdf: 'พิมพ์ / PDF', openNavigation: 'เปิดเมนูนำทาง', userMenu: 'เมนูผู้ใช้งาน',
      previous: 'ก่อนหน้า', next: 'ถัดไป', page: 'หน้า', all: 'ทั้งหมด', status: 'สถานะ', clearFilters: 'ล้างตัวกรอง',
      search: 'ค้นหา', noTransaction: 'ไม่มีรายการ', renderReady: 'พร้อมแสดงผล', waitingPcd: 'รอ PCD',
      complete: 'เสร็จสมบูรณ์', processing: 'กำลังประมวลผล', waiting: 'รอดำเนินการ',
      dataReady: 'ข้อมูลพร้อม', noImage: 'ไม่มีภาพ', points: 'จุด', fit: 'พอดีหน้าจอ', resetView: 'รีเซ็ตมุมมอง',
      zoomIn: 'ซูมเข้า', zoomOut: 'ซูมออก', fullscreen: 'เต็มจอ', closeImage: 'ปิดภาพ',
      configured: 'ค่าจริง', notConfigured: 'ยังไม่ได้ตั้งค่า', unknown: 'ไม่ทราบสถานะ',
      telemetryMissing: 'ไม่มีข้อมูล telemetry โดยตรง', save: 'บันทึก', saving: 'กำลังบันทึก…',
      reload: 'โหลดค่าใหม่', addLane: 'เพิ่ม Lane', removeLane: 'ลบ Lane', cancelLane: 'ยกเลิก Lane ใหม่',
      station: 'สถานี', lane: 'เลน', vehicleClass: 'ประเภทรถ', speed: 'ความเร็ว', timestamp: 'วันเวลา',
    },
    login: {
      eyebrow: 'สำนักงานควบคุมน้ำหนักยานพาหนะ กรมทางหลวง', title: 'ยินดีต้อนรับ',
      subtitle: 'เข้าสู่ระบบเพื่อดูข้อมูลการตรวจวัดแบบเรียลไทม์', username: 'ชื่อผู้ใช้งาน', password: 'รหัสผ่าน',
      usernamePlaceholder: 'กรอกชื่อผู้ใช้งาน', passwordPlaceholder: 'กรอกรหัสผ่าน', remember: 'จดจำอุปกรณ์นี้', rememberHint: 'คงการเข้าสู่ระบบไว้หลังปิดเบราว์เซอร์',
      submit: 'เข้าสู่ระบบ', authenticating: 'กำลังตรวจสอบ…',
      required: 'กรุณากรอกชื่อผู้ใช้งานและรหัสผ่าน', usernameRequired: 'กรุณากรอกชื่อผู้ใช้งาน', passwordRequired: 'กรุณากรอกรหัสผ่าน', invalid: 'ชื่อผู้ใช้งานหรือรหัสผ่านไม่ถูกต้อง',
      rateLimit: 'ลองเข้าสู่ระบบหลายครั้งเกินไป กรุณารอสักครู่แล้วลองใหม่', unavailable: 'ไม่สามารถเชื่อมต่อระบบได้ กรุณาลองใหม่อีกครั้ง', timeout: 'ระบบใช้เวลาตอบสนองนานเกินไป กรุณาลองใหม่', retry: 'ลองอีกครั้ง', secure: 'การเชื่อมต่อสำหรับเจ้าหน้าที่ที่ได้รับอนุญาตเท่านั้น',
      showPassword: 'แสดงรหัสผ่าน', hidePassword: 'ซ่อนรหัสผ่าน', logoAlt: 'ตราสำนักงานควบคุมน้ำหนักยานพาหนะ กรมทางหลวง', copyrightOwner: 'กรมทางหลวง สงวนลิขสิทธิ์',
      system_checking: 'กำลังตรวจสอบระบบ', system_ready: 'เชื่อมต่อระบบแล้ว', system_degraded: 'ระบบทำงานได้บางส่วน', system_unavailable: 'ไม่สามารถเชื่อมต่อระบบ',
    },
    firstPassword: {
      eyebrow: 'ตั้งค่าความปลอดภัยครั้งแรก', title: 'กรุณาเปลี่ยนรหัสผ่าน', description: 'บัญชีนี้กำลังใช้รหัสชั่วคราว คุณต้องตั้งรหัสใหม่ก่อนเข้าใช้งานระบบ',
      newPassword: 'รหัสผ่านใหม่', confirmPassword: 'ยืนยันรหัสผ่านใหม่', hint: 'ใช้รหัสอย่างน้อย 8 ตัวอักษร', minimum: 'รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร',
      mismatch: 'รหัสผ่านทั้งสองช่องไม่ตรงกัน', sameAsTemporary: 'รหัสใหม่ต้องไม่เหมือนรหัสชั่วคราว', failed: 'เปลี่ยนรหัสผ่านไม่สำเร็จ กรุณาลองใหม่',
      submit: 'บันทึกรหัสผ่านใหม่', saving: 'กำลังบันทึก…', signOut: 'กลับไปหน้าเข้าสู่ระบบ',
    },
    dashboard: {
      eyebrow: 'ภาพรวมการปฏิบัติงาน', title: 'ระบบตรวจวัดขนาดยานพาหนะแบบ 3 มิติ',
      subtitle: 'ติดตามสถานีตรวจวัดและข้อมูลยานพาหนะในภาพรวม', activeStations: 'สถานีที่ใช้งาน',
      vehiclesToday: 'ยานพาหนะวันนี้', lanesOnline: 'เลนที่ออนไลน์', alerts: 'รายการแจ้งเตือน',
      latest: 'รายการล่าสุด', stationHealth: 'สถานะสถานี', live: 'กำลังทำงาน', monitor: 'ดูการตรวจวัด',
      transactions: 'รายการรถ 3D', reports: 'รายงาน', systemReady: 'ระบบพร้อมใช้งาน',
      liveTitle: 'ติดตามแบบเรียลไทม์', liveSubtitle: 'รายการตรวจวัดล่าสุดจากทุกสถานี',
    },
    nav: {
      overview: 'ภาพรวม', live: 'ติดตามแบบเรียลไทม์', transactions: 'รายการรถ 3D', reports: 'รายงาน',
      devices: 'สถานะอุปกรณ์', notifications: 'การแจ้งเตือน', administration: 'จัดการระบบ', settings: 'ตั้งค่า',
    },
    transactions: {
      eyebrow: 'ข้อมูลการตรวจวัด', title: 'รายการรถ 3D', subtitle: 'ค้นหาและตรวจสอบข้อมูลยานพาหนะจากทุกสถานี', detailEyebrow: 'รายงานตรวจสอบรถ 3D',
      startDate: 'วันที่เริ่มต้น', stopDate: 'วันที่สิ้นสุด', lane: 'เลน', allLanes: 'ทุกเลน', search: 'ค้นหา',
      resultCount: 'รายการ', plate: 'ทะเบียน', station: 'สถานี', type: 'ประเภทรถ', dimensions: 'ขนาด (m)', time: 'เวลา',
      status: 'ข้อมูล', complete: 'ครบถ้วน', incomplete: 'ไม่ครบ', detail: 'รายละเอียดรถ', vehicleId: 'รหัสรถ',
      province: 'จังหวัด', lpr: 'ภาพ LPR', pcd: 'ภาพ PCD / 3D', noImage: 'ไม่มีภาพที่เปิดดูได้', closeDetail: 'ปิดรายละเอียด',
      health: 'คุณภาพข้อมูล', ready: 'พร้อมใช้งาน', review: 'ต้องตรวจสอบ', waiting: 'รอข้อมูล',
      clickRow: 'เลือกแถวเพื่อเปิดรายละเอียด', notDetected: 'ยังไม่พบจังหวัด', ocrReady: 'อ่านผล OCR แล้ว',
      caption: 'รายการรถ 3D เลือกแถวเพื่อดูรายละเอียดทั้งหมด', allStatuses: 'ทุกสถานะ', needsReview: 'ต้องตรวจสอบ',
      reportTitle: 'รายงานการตรวจวัดรถ 3D', allLanesPrint: 'ทุก Lane', results: 'รายการ', speed: 'ความเร็ว',
    },
    table: {
      pointCloud: 'ข้อมูลจุด 3 มิติ (Point Cloud)', roadCamera: 'กล้องถนน', frontCamera: 'กล้องด้านหน้า', ocrPlate: 'OCR / ทะเบียน',
      vehicleData: 'ข้อมูลรถ', dimensions: 'ขนาด', status: 'สถานะ', selectRow: 'เลือกแถวเพื่อเปิดรายละเอียดรถ',
      noImage: 'ไม่มีภาพ', provinceMissing: 'ยังไม่พบจังหวัด', provinceAvailable: 'จังหวัดพร้อม', ocrAvailable: 'มีผล OCR แล้ว',
      length: 'ความยาว', width: 'ความกว้าง', height: 'ความสูง', vehicleId: 'รหัสรถ',
      dataReady: 'ข้อมูลครบ', readyDetail: 'PCD, LPR และ OCR พร้อม', waitingDetail: 'รอภาพ PCD และ LPR',
      processingDetail: 'ข้อมูลบางส่วนต้องตรวจสอบ',
    },
    overview: {
      ariaLabel: 'ภาพรวมสถิติระบบตรวจวัดยานพาหนะ 3D', eyebrow: 'ภาพรวมสถิติ', title: 'ภาพรวมข้อมูลสถิติวันนี้',
      subtitle: 'สรุปปริมาณรถ ประสิทธิภาพรายเลน และความครบถ้วนของข้อมูล', updated: 'อัปเดตล่าสุด',
      refreshData: 'รีเฟรชข้อมูล', totalVehicles: 'รถทั้งหมดวันนี้', sinceMidnight: 'รายการตั้งแต่ 00:00 น.', lastHourVehicles: 'รถใน 1 ชั่วโมงล่าสุด',
      lanesWithData: 'เลนที่มีข้อมูล', dynamicLanes: 'รองรับจำนวนเลนแบบไดนามิก', configuredLanes: 'เลนที่ตั้งค่าไว้', dataComplete: 'ข้อมูลครบถ้วน',
      averageSpeed: 'ความเร็วเฉลี่ย', kmh: 'กม./ชม.', peakPeriod: 'ช่วงเวลาสูงสุด', vehicles: 'คัน', vsYesterday: 'เทียบเมื่อวาน', noHistoricalData: 'ไม่มีข้อมูลย้อนหลัง', lprReadRate: 'อัตราอ่านป้ายได้', needsReview: 'รายการต้องตรวจสอบ', ofRecords: 'ของรายการทั้งหมด', recordsNeedReview: 'รายการมีข้อมูลที่ต้องตรวจสอบ', vsPreviousHour: 'เทียบชั่วโมงก่อน', noTrafficBaseline: 'ยังไม่มีฐานเปรียบเทียบ',
      trafficByHour: 'ปริมาณรถรายชั่วโมง', trafficLabel: 'ปริมาณรถรายชั่วโมง', classLabel: 'ประเภทรถ', lanePerformanceLabel: 'ประสิทธิภาพรายเลน', qualityLabel: 'คุณภาพข้อมูล', vehicleClass: 'สัดส่วนประเภทรถ', noTodayData: 'ยังไม่มีข้อมูลวันนี้', records: 'รายการ',
      lanePerformance: 'สถิติแยกตามช่องจราจร', viewLive: 'ดูข้อมูลเรียลไทม์', lane: 'ช่อง', vehicleCount: 'จำนวนรถ',
      share: 'สัดส่วน', average: 'ความเร็วเฉลี่ย', lastHour: '1 ชั่วโมงล่าสุด', complete: 'ข้อมูลครบ', incomplete: 'ไม่ครบ', latest: 'รายการล่าสุด',
      noLaneData: 'ยังไม่มีข้อมูลรายเลนในวันนี้', dataQuality: 'รายการที่ต้องตรวจสอบ', openNotifications: 'เปิดศูนย์การแจ้งเตือน',
      missingLpr: 'ไม่มีภาพ LPR', missingOverview: 'ไม่มีภาพรวมรถ', missingPcd: 'ไม่มีข้อมูลจุด 3 มิติ', missingOcr: 'OCR อ่านทะเบียนไม่ได้', missingProvince: 'อ่านจังหวัดไม่ได้', startDate: 'วันที่เริ่มต้น', stopDate: 'วันที่สิ้นสุด', laneFilter: 'กรองตามเลน', allLanes: 'ทุกเลน', applyFilters: 'ใช้ตัวกรอง', filterHint: 'เลือกช่วงเวลาเพื่อดูข้อมูลเชิงลึก แล้วกดแถวเลนเพื่อเปิดรายการ',
    },
    live: {
      ariaLabel: 'ศูนย์ควบคุมระบบตรวจวัดยานพาหนะ 3D', eyebrow: 'ศูนย์ควบคุมการตรวจวัดรถ 3D', title: 'ติดตามการตรวจวัด 3D แบบเรียลไทม์',
      stationFallback: 'สถานี 3D', lanes: 'ช่องจราจร', healthy: 'ข้อมูลไหลปกติ', checking: 'รอตรวจสอบสถานะ',
      refresh: 'รีเฟรช', retry: 'ลองอีกครั้ง', viewer: 'ตัวแสดงข้อมูลจุด 3 มิติ', history: 'ประวัติ',
      renderReady: 'พร้อมแสดงผล', waitingPcd: 'รอ PCD', ocrCrop: 'ภาพตัด OCR', completed: 'เสร็จสมบูรณ์',
      noCrop: 'ไม่มีภาพตัด', vehicleDetails: 'รายละเอียดรถ', measurements: 'ค่าการวัด 3 มิติ',
      lprCamera: 'กล้อง LPR', licensePlateCamera: 'กล้องป้ายทะเบียน', overview: 'ภาพรวม', vehicleOverview: 'ภาพรวมรถ',
      waitingOverview: 'กำลังรอภาพภาพรวม', ocrEvidence: 'หลักฐาน OCR', recognized: 'อ่านได้', recognizedText: 'ข้อความที่อ่านได้',
      noLpr: 'ยังไม่มีภาพ LPR', noOverview: 'กำลังรอภาพรวมรถ', overviewDisabledStatus: 'ปิดใช้งาน', overviewDisabled: 'ไม่ได้เปิดใช้งานกล้องภาพรวมสำหรับเลนนี้', noCropPlate: 'ไม่มีภาพตัดป้ายทะเบียน', confidence: 'ความมั่นใจ: ไม่มีข้อมูลจาก OCR API',
      recentEyebrow: 'กิจกรรมล่าสุด', recentVehicles: 'รถที่ผ่านล่าสุด', returnToLive: 'กลับไปดูรถปัจจุบัน', searchPlaceholder: 'ค้นหาทะเบียน / รหัสรายการ',
      allLanes: 'ทุกเลน', allStatuses: 'ทุกสถานะ', clearFilters: 'ล้างตัวกรอง', showing: 'แสดง', from: 'จาก', records: 'รายการ',
      transactionId: 'รหัสรายการ', pointCloud: 'ข้อมูลจุด 3 มิติ', overviewSnapshot: 'ภาพรวมรถ', lprSource: 'แหล่งภาพ LPR',
      pipeline: 'ขั้นตอนประมวลผล 3 มิติ', printEvidence: 'หลักฐานภาพสำหรับพิมพ์รายงาน', noTransaction: 'ไม่มีรายการ',
      stageSensor: 'เซนเซอร์ 3D', stagePointCloud: 'ข้อมูลจุด 3 มิติ', stageOverview: 'ภาพรวม', stageLpr: 'LPR', stageOcr: 'OCR',
      stageAi: 'จำแนกด้วย AI', stageDatabase: 'ฐานข้อมูล', stageCompleted: 'เสร็จสมบูรณ์', stageSuccess: 'สำเร็จ', stageProcessing: 'กำลังทำงาน', stageWaiting: 'รอดำเนินการ', stageDisabled: 'ไม่ใช้งาน',
      pipelineWorking: 'กำลังประมวลผล', pipelineSuccess: 'สำเร็จ', noImageOverview: 'ไม่มีภาพรวมรถ', noImageLpr: 'ไม่มีภาพ LPR', noImageCrop: 'ไม่มีภาพตัดป้ายทะเบียน',
      previousVehicle: 'รถก่อนหน้า', nextVehicle: 'รถถัดไป', closeDetail: 'ปิดรายละเอียด', print: 'พิมพ์ PDF',
      statsAria: 'สถิติการจราจรแบบเรียลไทม์', statsEyebrow: 'ภาพรวมการจราจร', statsScope: 'ข้อมูลวันนี้', statsTotal: 'รถทั้งหมดวันนี้', statsLastHour: 'รถใน 1 ชั่วโมงล่าสุด', statsAvgSpeed: 'ความเร็วเฉลี่ย', statsComplete: 'ข้อมูลครบถ้วน', statsRecords: 'รายการ', statsKmh: 'กม./ชม.', statsNeedsReview: 'รายการต้องตรวจสอบ', statsVsPrevious: 'เทียบชั่วโมงก่อน', statsNoComparison: 'ยังไม่มีฐานเปรียบเทียบ',
    },
    reports: {
      eyebrow: 'วิเคราะห์คุณภาพการอ่านป้ายทะเบียน', title: 'สรุปผลการอ่านป้ายทะเบียน', subtitle: 'เลือกช่วงเวลาเพื่อตรวจสอบคุณภาพการอ่านป้ายทะเบียนจากธุรกรรมจริง',
      print: 'พิมพ์ / PDF', export: 'ส่งออก CSV', exporting: 'กำลังส่งออก…', insights: 'ข้อมูลเชิงลึก', dailyTrend: 'แนวโน้มรายวัน', laneCount: 'เลน', ftpClassCode: 'รหัสคลาส Sensor',
      startDate: 'วันเริ่มต้น', startTime: 'เวลาเริ่มต้น', stopDate: 'วันสิ้นสุด', stopTime: 'เวลาสิ้นสุด',
      lane: 'เลน', allLanes: 'ทุกเลน', target: 'จำนวนเป้าหมาย', targetHelp: 'จำนวนที่ผู้ใช้ต้องการนับ', systemDetected: 'ตรวจพบจากระบบ',
      selectedRange: 'เฉพาะช่วงเวลาที่เลือก', complete: 'อ่านได้ครบถ้วน', incomplete: 'อ่านได้ไม่ครบถ้วน', notRead: 'อ่านป้ายทะเบียนไม่ได้', pending: 'ยังไม่ได้บันทึกผลนับ',
      targetPercent: 'ของเป้าหมาย', enterTarget: 'กรอกจำนวนเป้าหมาย', readingQuality: 'คุณภาพการอ่าน', ratio: 'สัดส่วนผลการอ่าน',
      records: 'รายการ', manualLabel: 'จำนวนที่ผู้ใช้กรอก', manualSummary: 'สรุปผลที่ผู้ใช้กรอก', note: 'หมายเหตุ', notePlaceholder: 'เช่น ตรวจนับซ้ำจากภาพกล้อง', overTarget: 'จำนวนที่กรอกมากกว่าจำนวนเป้าหมาย',
      saveSummary: 'บันทึกผลสรุป', saving: 'กำลังบันทึก…', saved: 'บันทึกผลสรุปเรียบร้อยแล้ว', saveFailed: 'ไม่สามารถบันทึกผลสรุปได้',
      laneComparison: 'เปรียบเทียบรายเลน', compareByLane: 'เปรียบเทียบผลตามเลน', successful: 'สำเร็จ', hourlyTrend: 'แนวโน้มรายชั่วโมง', byTime: 'ผลตามช่วงเวลา',
      transactionDetail: 'รายละเอียดรายการ', allResults: 'ทุกผลการอ่าน', dateTime: 'วันเวลา', plate: 'ทะเบียน', province: 'จังหวัด', result: 'ผลการอ่าน', image: 'ภาพ',
      loading: 'กำลังโหลดข้อมูล…', noRangeData: 'ไม่มีข้อมูลในช่วงเวลานี้', openPlateImage: 'เปิดภาพป้ายทะเบียน', plateImage: 'ภาพป้ายทะเบียน', closeImage: 'ปิดภาพ',
      closeHint: 'คลิกด้านนอกหรือกด Esc เพื่อปิด', invalidRange: 'กรุณาระบุวันและเวลาให้ครบถ้วน', endBeforeStart: 'ช่วงเวลาสิ้นสุดต้องมากกว่าช่วงเวลาเริ่มต้น',
      readComplete: 'อ่านสมบูรณ์', readIncomplete: 'อ่านไม่สมบูรณ์', readNot: 'ไม่อ่านป้ายทะเบียน',
    },
    utility: {
      notificationEyebrow: 'ศูนย์คุณภาพข้อมูล', notificationTitle: 'การแจ้งเตือน', notificationSubtitle: 'รายการวันนี้ที่หลักฐาน PCD, LPR, ภาพรวม หรือ OCR ยังไม่ครบ',
      time: 'เวลา', plate: 'ทะเบียน', issue: 'ปัญหาที่พบ', noIncomplete: 'ไม่พบรายการข้อมูลไม่ครบในวันนี้', inspect: 'ตรวจสอบ', missingLpr: 'ไม่มีภาพ LPR', missingPcd: 'ไม่มีข้อมูลจุด 3 มิติ', missingOverview: 'ไม่มีภาพรวมรถ', missingOcr: 'OCR อ่านทะเบียนไม่ได้', missingProvince: 'อ่านจังหวัดไม่ได้',
      deviceEyebrow: 'สถานะระบบ', deviceTitle: 'สถานะอุปกรณ์และบริการ', deviceSubtitle: 'แสดงเฉพาะสถานะที่อนุมานได้จากข้อมูลล่าสุด และจะไม่รายงานว่า “ปกติ” หากไม่มี telemetry',
      deviceCamera: 'กล้อง LPR', deviceLidar: 'LiDAR / PCD', deviceOcr: 'ระบบ OCR', deviceDatabase: 'ฐานข้อมูล', deviceSocket: 'Socket.IO',
      latestData: 'พบข้อมูลล่าสุดวันนี้', noTelemetry: 'ไม่มีข้อมูล telemetry โดยตรง', working: 'มีการทำงานล่าสุด', unknown: 'ไม่ทราบสถานะ',
      discoveredLanes: 'เลนที่ตรวจพบ', lanesFound: 'เลนที่พบในข้อมูลวันนี้', noLane: 'ยังไม่พบข้อมูลเลนวันนี้',
      preferencesEyebrow: 'การตั้งค่าผู้ใช้งาน', preferencesTitle: 'ตั้งค่า', preferencesSubtitle: 'การตั้งค่าที่ผู้ใช้ปรับได้โดยไม่กระทบการรับข้อมูล 3D',
      account: 'บัญชีผู้ใช้งาน', operator: 'ผู้ปฏิบัติงาน · สิทธิ์ผู้ปฏิบัติงาน', language: 'ภาษา', languageHint: 'เปลี่ยนภาษาได้จากตัวเลือกบนแถบด้านบน',
      integration: 'การตั้งค่าระบบเชื่อมต่อ', readOnly: 'อ่านอย่างเดียว · ติดต่อผู้ดูแลระบบเพื่อเปลี่ยนแปลง', refresh: 'รีเฟรช',
    },
    settings: {
      eyebrow: 'การตั้งค่าผู้ดูแลระบบ', title: 'ตั้งค่าระบบ 3D', subtitle: 'ค่าจริงของสถานีและอุปกรณ์ 3D พร้อมคำอธิบายผลกระทบก่อนแก้ไข', reload: 'โหลดค่าใหม่',
      stationIdentity: 'ข้อมูลประจำสถานี', stationInfo: 'ข้อมูลประจำสถานี', stationHelp: 'ใช้ระบุสถานีที่สร้าง Transaction 3D',
      stationCode: 'รหัสสถานี', stationCodeHelp: 'รหัสสถานีที่บันทึกพร้อม Transaction 3D', stationName: 'ชื่อสถานี', stationNameHelp: 'ชื่อสถานีที่แสดงบน Dashboard, Transaction และรายงาน',
      stationIp: 'IP ของสถานี', stationIpHelp: 'IP ประจำสถานีสำหรับใช้อ้างอิงภายในระบบ 3D ไม่ใช่ IP ของ Sensor', exampleIp: 'เช่น 10.1.28.100',
      ocrEngine: 'ระบบ OCR', ocrHelp: 'บริการอ่านข้อความป้ายทะเบียน ปัจจุบันตั้งค่าที่ backend และต้องรีสตาร์ตเมื่อมีการเปลี่ยนแปลง', saveStation: 'บันทึกข้อมูลสถานี',
      laneManagement: 'การจัดการเลน', allLanes: 'ช่องจราจรทั้งหมด', laneManagementHelp: 'เพิ่มได้ตามจำนวน Sensor จริง แต่เลนและ Sensor IP/Port ห้ามซ้ำกัน', addLane: '+ เพิ่มเลน',
      laneConfiguration: 'การตั้งค่าเลน', laneHelp: 'หมายเลขช่องจราจรที่ข้อมูลชุดนี้เป็นของ', sensorIp: 'IP ของ Sensor', sensorIpHelp: 'IP ของเครื่องตรวจวัด 3 มิติที่ส่ง TCP/XML', sensorPort: 'พอร์ต Sensor', sensorPortHelp: 'พอร์ต TCP สำหรับรับเหตุการณ์จาก Sensor',
      cameraUrl: 'URL กล้อง / LPR', cameraUrlHelp: 'URL สำหรับเรียกรับภาพรถและป้ายทะเบียน', overviewSnapshot: 'เปิดภาพรวมรถ', overviewHelp: 'ถ่ายภาพรถเต็มคันเมื่อได้รับเหตุการณ์ transit_begin โดยเก็บแยกจาก LPR', overviewCameraUrl: 'URL กล้องภาพรวม', overviewCameraHelp: 'จัดเก็บภาพของเลนนี้ไว้ที่ public/overview/images/.../Lane', overviewDelay: 'หน่วงเวลาภาพรวม (มิลลิวินาที)', overviewDelayHelp: 'หน่วงเวลา 0–10000 มิลลิวินาทีเพื่อให้รถอยู่กลางภาพ',
      pcdUrl: 'URL เซิร์ฟเวอร์ PCD', pcdUrlHelp: 'URL HTTP ของ Sensor ที่ใช้ค้นหาหรือดาวน์โหลดไฟล์ Point Cloud', classIds: 'รหัสประเภทรถ', classIdsHelp: 'รหัสประเภทรถที่เลนนี้ยอมรับ คั่นด้วยเครื่องหมายจุลภาค', detailedClassCode: 'รหัสคลาส Sensor แบบละเอียด', detailedClassCodeHelp: 'รหัสคลาสแบบละเอียด (เช่น 500, 525, 528) เว้นว่างเพื่อใช้การกรองด้วย class_id เดิม', expectedDirection: 'ทิศทาง Sensor ที่คาดไว้', expectedDirectionHelp: 'ทิศทางดิบของ Sensor เช่น I หรือ O เว้นว่างจนกว่าจะยืนยันทิศทางปกติของเลนนี้',
      save: 'บันทึก', remove: 'ลบเลน', cancelLane: 'ยกเลิกเลนใหม่', noteTitle: 'หมายเหตุการใช้งาน', note: 'การเปลี่ยน Sensor IP, Port, Camera หรือ PCD จะถูกบันทึกทันที แต่ต้องรีสตาร์ต backend เพื่อสร้างการเชื่อมต่อ Sensor ใหม่',
      realValue: 'ค่าจริง', saving: 'กำลังบันทึก…', saved: 'บันทึกแล้ว', loadFailed: 'โหลดการตั้งค่าไม่สำเร็จ', validation: 'กรุณาตรวจสอบข้อมูลการตั้งค่า', minimumLane: 'ต้องเหลือเลนที่บันทึกไว้อย่างน้อย 1 รายการ', confirmRemove: 'ยืนยันลบ', removeImpact: 'หลัง restart ระบบจะหยุดรับข้อมูลจากเลนนี้', confirmStation: 'ยืนยันข้อมูลสถานีสำหรับ Transaction ใหม่หรือไม่?', stationSaved: 'บันทึกข้อมูลสถานีแล้ว Transaction ใหม่จะใช้ค่านี้ทันที',
    },
    pointCloud: {
      tools: 'เครื่องมือข้อมูลจุด', fit: 'จัดข้อมูลจุดให้พอดีหน้าจอ', zoomIn: 'ซูมเข้า', zoomOut: 'ซูมออก', reset: 'รีเซ็ตมุมมองข้อมูลจุด', fullscreen: 'เปิดข้อมูลจุดเต็มจอ',
      heightLegend: 'สีแสดงระดับความสูงของข้อมูลจุด', lowHigh: 'ระดับความสูง ต่ำ → สูง', calculating: 'กำลังคำนวณกรอบขอบเขต…', noData: 'ยังไม่มีข้อมูลจุด 3 มิติ', fallback: 'แสดงภาพสำรอง',
      view: 'มุมมองข้อมูลจุด', isometric: 'มุมมองสามมิติ', oblique: 'มุมฉายเฉียง', obliqueShort: 'เฉียง', top: 'มุมมองด้านบน', front: 'มุมมองด้านหน้า', side: 'มุมมองด้านข้าง', resetTop: 'รีเซ็ต', loading: 'กำลังสร้างแบบจำลอง 3D…',
      drag: 'ลากเพื่อหมุน', pan: 'คลิกขวาเพื่อเลื่อน', scroll: 'กด Alt แล้วเลื่อนเมาส์เพื่อซูม', orthographic: 'มุมมองรักษาสัดส่วน', inspection: 'ตรวจสอบข้อมูลจุด 3 มิติ', close: 'ปิด',
      displayMode: 'โหมดการแสดงผล', measurement: 'ตรวจวัด', realistic: 'สมจริง', views: 'มุมมองมาตรฐาน', cameraSide: 'ด้านที่มอง', frontSide: 'หัวรถ', rearSide: 'ท้ายรถ', cameraTools: 'เครื่องมือกล้อง',
      iso: 'สามมิติ', home: 'คืนมุมเริ่มต้น', loadError: 'ไม่สามารถโหลดข้อมูล Point Cloud ได้', fullscreenUnavailable: 'เบราว์เซอร์ไม่สามารถเปิดเต็มจอได้',
      webglFallback: 'อุปกรณ์นี้ใช้ WebGL ไม่ได้ กำลังแสดงภาพ 2D สำรอง', building3d: 'กำลังสร้างแบบจำลอง 3 มิติ…', webgl3d: '3D WebGL', canvasFallback: '2D Canvas',
      height: 'ความสูง', forward: 'ทิศทางรถ', interaction3d: 'ลากเพื่อหมุน · คลิกขวาเพื่อเลื่อน · เลื่อนเมาส์เพื่อซูม', interaction2d: 'เลือกมุมมอง · กด +/− เพื่อซูม',
    },
    loginPreview: {
      console: 'ตัวอย่างความสามารถของระบบ', demo: 'ข้อมูลตัวอย่าง', detected: 'ตัวอย่างป้ายทะเบียน', length: 'ความยาว', width: 'ความกว้าง', height: 'ความสูง', speed: 'ความเร็ว', metrics: 'ค่าตรวจวัดยานพาหนะ',
      dimensionTitle: 'ระบบตรวจวัดขนาดยานพาหนะแบบ 3 มิติ', dimensionSubtitle: 'เพื่อการบริหารจัดการโครงข่ายทางหลวงอย่างมีประสิทธิภาพ', live: 'สด', dimensionMap: 'แผนผังขนาดรถ', demoVehicle: 'เซนเซอร์ 3D · รถตัวอย่าง',
      detection: 'ตรวจจับแบบเรียลไทม์', measurement: 'ตรวจวัดขนาด 3 มิติ', storage: 'จัดเก็บข้อมูลปลอดภัย', analytics: 'วิเคราะห์ข้อมูล', province: 'กรุงเทพมหานคร',
    },
    profile: { operator: 'ผู้ปฏิบัติงาน', accountSettings: 'ตั้งค่าบัญชี' },
  },
  en: {
    brand: { department: 'DEPARTMENT OF HIGHWAYS', system: '3D Vehicle Scanner System' },
    common: {
      thai: 'ไทย', english: 'EN', online: 'Online', offline: 'Offline', loading: 'Loading…', signIn: 'Sign in', signOut: 'Sign out',
      close: 'Close', language: 'Language', today: 'Today', viewAll: 'View all', refresh: 'Refresh', noData: 'No data in this time range',
      dataError: 'Unable to load data', updating: 'Updating data…', updateFailed: 'Unable to update data', updated: 'Updated', lastUpdated: 'Last updated', retry: 'Try again', printPdf: 'Print / PDF', openNavigation: 'Open navigation', userMenu: 'User menu',
      previous: 'Previous', next: 'Next', page: 'Page', all: 'All', status: 'Status', clearFilters: 'Clear filters', search: 'Search', noTransaction: 'No transaction',
      renderReady: 'Ready to render', waitingPcd: 'Waiting for PCD', complete: 'Complete', processing: 'Processing', waiting: 'Waiting', dataReady: 'Data ready',
      noImage: 'No image', points: 'points', fit: 'Fit', resetView: 'Reset view', zoomIn: 'Zoom in', zoomOut: 'Zoom out', fullscreen: 'Fullscreen', closeImage: 'Close image',
      configured: 'Configured', notConfigured: 'Not configured', unknown: 'Unknown', telemetryMissing: 'No direct telemetry', save: 'Save', saving: 'Saving…',
      reload: 'Reload values', addLane: 'Add Lane', removeLane: 'Remove Lane', cancelLane: 'Cancel new Lane', station: 'Station', lane: 'Lane', vehicleClass: 'Vehicle class', speed: 'Speed', timestamp: 'Timestamp',
    },
    login: {
      eyebrow: 'Department of Highways Weight Control Office', title: 'Welcome', subtitle: 'Sign in to monitor vehicle measurement data in real time', username: 'Username', password: 'Password',
      usernamePlaceholder: 'Enter your username', passwordPlaceholder: 'Enter your password', remember: 'Remember this device', rememberHint: 'Stay signed in after closing the browser',
      submit: 'Sign in', authenticating: 'Authenticating…',
      required: 'Enter your username and password', usernameRequired: 'Enter your username', passwordRequired: 'Enter your password', invalid: 'The username or password is incorrect',
      rateLimit: 'Too many sign-in attempts. Wait a moment and try again.', unavailable: 'The system is unavailable. Please try again.', timeout: 'The system took too long to respond. Please try again.', retry: 'Try again', secure: 'For authorized operations staff only',
      showPassword: 'Show password', hidePassword: 'Hide password', logoAlt: 'Department of Highways Weight Control Office emblem', copyrightOwner: 'Department of Highways. All rights reserved.',
      system_checking: 'Checking system connection', system_ready: 'System connected', system_degraded: 'System partially available', system_unavailable: 'Unable to connect to system',
    },
    firstPassword: {
      eyebrow: 'First-time security setup', title: 'Change your password', description: 'This account is using a temporary password. Set a new password before accessing the system.',
      newPassword: 'New password', confirmPassword: 'Confirm new password', hint: 'Use at least 8 characters', minimum: 'Password must contain at least 8 characters',
      mismatch: 'The passwords do not match', sameAsTemporary: 'The new password must differ from the temporary password', failed: 'Unable to change the password. Please try again.',
      submit: 'Save new password', saving: 'Saving…', signOut: 'Return to sign in',
    },
    dashboard: {
      eyebrow: 'Operations overview', title: '3D Vehicle Measurement System', subtitle: 'Monitor measurement stations and vehicle data at a glance', activeStations: 'Active stations', vehiclesToday: 'Vehicles today', lanesOnline: 'Lanes online', alerts: 'Alerts',
      latest: 'Latest transactions', stationHealth: 'Station health', live: 'Live', monitor: 'Open monitor', transactions: '3D transactions', reports: 'Reports', systemReady: 'System ready', liveTitle: 'Live monitor', liveSubtitle: 'Latest measurement transactions from every station',
    },
    nav: { overview: 'Overview', live: 'Live monitor', transactions: '3D transactions', reports: 'Reports', devices: 'Device health', notifications: 'Notifications', administration: 'Administration', settings: 'Settings' },
    transactions: {
      eyebrow: 'Measurement data', title: '3D transactions', subtitle: 'Search and inspect vehicle data from every station', detailEyebrow: '3D VEHICLE INSPECTION REPORT', startDate: 'Start date', stopDate: 'End date', lane: 'Lane', allLanes: 'All lanes', search: 'Search', resultCount: 'results', plate: 'Plate', station: 'Station', type: 'Vehicle type', dimensions: 'Dimensions (m)', time: 'Time', status: 'Data', complete: 'Complete', incomplete: 'Incomplete', detail: 'Vehicle detail', vehicleId: 'Vehicle ID', province: 'Province', lpr: 'LPR image', pcd: 'PCD / 3D image', noImage: 'No viewable image', closeDetail: 'Close detail', health: 'Transaction health', ready: 'Ready', review: 'Review', waiting: 'Waiting', clickRow: 'Click a row to inspect details', notDetected: 'Province not detected', ocrReady: 'OCR result available', caption: '3D vehicle transactions. Select a row to open the full vehicle detail.', allStatuses: 'All statuses', needsReview: 'Needs review', reportTitle: '3D Vehicle Measurement Report', allLanesPrint: 'All lanes', results: 'results', speed: 'Speed',
    },
    table: { pointCloud: '3D POINT CLOUD', roadCamera: 'ROAD CAMERA', frontCamera: 'FRONT CAMERA', ocrPlate: 'OCR / PLATE', vehicleData: 'VEHICLE DATA', dimensions: 'DIMENSIONS', status: 'STATUS', selectRow: 'Select a row to open the vehicle detail', noImage: 'No image', provinceMissing: 'Province not detected', provinceAvailable: 'Province available', ocrAvailable: 'OCR result available', length: 'Length', width: 'Width', height: 'Height', vehicleId: 'Vehicle ID', dataReady: 'Data ready', readyDetail: 'PCD, LPR and OCR ready', waitingDetail: 'Waiting for PCD and LPR', processingDetail: 'Some data needs review' },
    overview: {
      ariaLabel: '3D vehicle measurement statistics overview', eyebrow: 'Statistics overview', title: 'Today’s statistics overview', subtitle: 'Summarize vehicle volume, lane performance and data completeness', updated: 'Last updated', refreshData: 'Refresh data', totalVehicles: 'All vehicles today', sinceMidnight: 'Records since 00:00', lastHourVehicles: 'Vehicles in last hour', lanesWithData: 'Lanes with data', dynamicLanes: 'Supports dynamic lane counts', configuredLanes: 'configured lanes', dataComplete: 'Complete data', averageSpeed: 'Average speed', kmh: 'km/h', peakPeriod: 'Peak period', vehicles: 'vehicles', vsYesterday: 'vs yesterday', noHistoricalData: 'No historical data', lprReadRate: 'LPR read rate', needsReview: 'Needs review', ofRecords: 'of all records', recordsNeedReview: 'records need review', vsPreviousHour: 'vs previous hour', noTrafficBaseline: 'No comparison baseline', trafficByHour: 'Traffic by hour', trafficLabel: 'TRAFFIC BY HOUR', classLabel: 'VEHICLE CLASS', vehicleClass: 'Vehicle class', noTodayData: 'No data today', records: 'records', lanePerformance: 'Lane performance', lanePerformanceLabel: 'LANE PERFORMANCE', qualityLabel: 'DATA QUALITY', viewLive: 'View live data', lane: 'Lane', vehicleCount: 'Vehicle count', lastHour: 'Last hour', share: 'Share', average: 'Average speed', complete: 'Complete', incomplete: 'Incomplete', latest: 'Latest transaction', noLaneData: 'No lane data today', dataQuality: 'Items to review', openNotifications: 'Open notification center', missingLpr: 'Missing LPR image', missingOverview: 'Missing Overview image', missingPcd: 'Missing Point Cloud', missingOcr: 'OCR could not read the plate', missingProvince: 'Province not detected'
    },
    live: {
      ariaLabel: '3D vehicle measurement control center', eyebrow: '3D Vehicle Inspection Control Center', title: 'Real-time 3D Monitoring', stationFallback: '3D station', lanes: 'lanes', healthy: 'Data flowing normally', checking: 'Checking status', refresh: 'Refresh', retry: 'Try again', viewer: '3D point-cloud viewer', history: 'History', renderReady: 'Ready', waitingPcd: 'Waiting for PCD', ocrCrop: 'OCR crop', completed: 'Completed', noCrop: 'No crop image', vehicleDetails: 'Vehicle details', measurements: '3D measurements', lprCamera: 'LPR camera', licensePlateCamera: 'License plate camera', overview: 'Overview', vehicleOverview: 'Vehicle overview', waitingOverview: 'Waiting for overview image', ocrEvidence: 'OCR evidence', recognized: 'Recognized', recognizedText: 'Recognized text', noLpr: 'No LPR image yet', noOverview: 'Waiting for overview image', overviewDisabledStatus: 'Disabled', overviewDisabled: 'The overview camera is not enabled for this lane', noCropPlate: 'No plate crop image', confidence: 'Confidence: no data from OCR API', recentEyebrow: 'Recent activity', recentVehicles: 'Recent vehicles', returnToLive: 'Return to current vehicle', searchPlaceholder: 'Search plate / transaction ID', allLanes: 'All lanes', allStatuses: 'All statuses', clearFilters: 'Clear filters', showing: 'Showing', from: 'of', records: 'records', transactionId: 'Transaction ID', pointCloud: '3D point cloud', overviewSnapshot: 'Overview snapshot', lprSource: 'LPR source', pipeline: '3D processing pipeline', printEvidence: 'Image evidence for the report', noTransaction: 'No transaction', stageSensor: '3D sensor', stagePointCloud: 'Point cloud', stageOverview: 'Overview', stageLpr: 'LPR', stageOcr: 'OCR', stageAi: 'AI classification', stageDatabase: 'Database', stageCompleted: 'Completed', stageSuccess: 'Complete', stageProcessing: 'Processing', stageWaiting: 'Waiting', stageDisabled: 'Disabled', pipelineWorking: 'Processing', pipelineSuccess: 'Complete', noImageOverview: 'No overview image', noImageLpr: 'No LPR image', noImageCrop: 'No plate crop image', previousVehicle: 'Previous vehicle', nextVehicle: 'Next vehicle', closeDetail: 'Close detail', print: 'Print PDF', statsAria: 'Real-time traffic statistics', statsEyebrow: 'Traffic overview', statsScope: 'Today', statsTotal: 'Vehicles today', statsLastHour: 'Last hour', statsAvgSpeed: 'Average speed', statsComplete: 'Complete data', statsRecords: 'records', statsKmh: 'km/h', statsNeedsReview: 'Need review', statsVsPrevious: 'vs previous hour', statsNoComparison: 'No comparison baseline'
    },
    reports: {
      eyebrow: 'Analytics & LPR quality', title: 'License plate reading summary', subtitle: 'Choose a time range to review license plate reading quality from real transactions', print: 'Print / PDF', startDate: 'Start date', startTime: 'Start time', stopDate: 'End date', stopTime: 'End time', lane: 'Lane', allLanes: 'All lanes', target: 'Target count', targetHelp: 'Number of vehicles the user wants to report', systemDetected: 'Detected by the system', selectedRange: 'Selected range only', complete: 'Read completely', incomplete: 'Partially read', notRead: 'Plate not read', pending: 'Not yet counted', targetPercent: 'of target', enterTarget: 'Enter target count', readingQuality: 'READING QUALITY', ratio: 'Reading result ratio', records: 'records', manualLabel: 'MANUAL COUNT', manualSummary: 'User-entered summary', note: 'Note', notePlaceholder: 'e.g. Recounted from camera images', overTarget: 'Entered count is greater than the target', saveSummary: 'Save summary', saving: 'Saving…', saved: 'Summary saved successfully', saveFailed: 'Unable to save the summary', laneComparison: 'LANE COMPARISON', compareByLane: 'Compare results by lane', successful: 'Complete', hourlyTrend: 'HOURLY TREND', byTime: 'Results by time', transactionDetail: 'TRANSACTION DETAIL', allResults: 'All reading results', dateTime: 'Date and time', plate: 'Plate', province: 'Province', result: 'Reading result', image: 'Image', loading: 'Loading data…', noRangeData: 'No data in this time range', openPlateImage: 'Open plate image', plateImage: 'Plate image', closeImage: 'Close image', closeHint: 'Click outside or press Esc to close', invalidRange: 'Please provide all dates and times', endBeforeStart: 'End time must be later than start time', readComplete: 'Read completely', readIncomplete: 'Partially read', readNot: 'Plate not read'
    },
    utility: {
      notificationEyebrow: 'DATA QUALITY CENTER', notificationTitle: 'Notifications', notificationSubtitle: 'Today’s items with incomplete PCD, LPR, overview or OCR evidence', time: 'Time', plate: 'Plate', issue: 'Issue', noIncomplete: 'No incomplete records today', inspect: 'Inspect', missingLpr: 'Missing LPR image', missingPcd: 'Missing point-cloud data', missingOverview: 'Missing overview image', missingOcr: 'OCR could not read the plate', missingProvince: 'Province not detected', deviceEyebrow: 'SYSTEM STATUS', deviceTitle: 'Device and service status', deviceSubtitle: 'Only status inferred from recent data is shown; the system will not report “normal” without telemetry', deviceCamera: 'LPR camera', deviceLidar: 'LiDAR / PCD', deviceOcr: 'OCR engine', deviceDatabase: 'Database', deviceSocket: 'Socket.IO', latestData: 'Recent data found today', noTelemetry: 'No direct telemetry', working: 'Recent activity detected', unknown: 'Status unknown', discoveredLanes: 'DISCOVERED LANES', lanesFound: 'Lanes found in today’s data', noLane: 'No lane data today', preferencesEyebrow: 'USER PREFERENCES', preferencesTitle: 'Settings', preferencesSubtitle: 'User preferences that do not affect 3D data ingestion', account: 'User account', operator: 'Operator · Operator access', language: 'Language', languageHint: 'Change language from the selector in the top bar', integration: '3D system settings', readOnly: 'Read-only · Contact an administrator to change this', refresh: 'Refresh'
    },
    settings: {
      eyebrow: 'ADMIN CONFIGURATION', title: '3D system settings', subtitle: 'Current station and 3D device values with impact notes before editing', reload: 'Reload values',
      stationIdentity: 'STATION IDENTITY', stationInfo: 'Station identity', stationHelp: 'Identifies which station creates 3D transactions', stationCode: 'Station code', stationCodeHelp: 'Station code stored with new 3D transactions', stationName: 'Station name', stationNameHelp: 'Name shown on Dashboard, Transactions and Reports', stationIp: 'Station IP', stationIpHelp: 'Station IP retained as local 3D metadata, not the Sensor IP', exampleIp: 'e.g. 10.1.28.100',
      ocrEngine: 'OCR engine', ocrHelp: 'Plate-text service; currently configured in the backend and requires a restart after changes', saveStation: 'Save station data', configured: 'Configured', missingConfig: 'Not configured',
      laneManagement: 'LANE MANAGEMENT', allLanes: 'All lanes', laneManagementHelp: 'Add lanes to match the real Sensors; Lane and Sensor IP/Port must be unique', addLane: '+ Add Lane', laneConfiguration: 'LANE CONFIGURATION', laneHelp: 'Lane number represented by this configuration', sensorIp: 'Sensor IP', sensorIpHelp: 'IP address of the 3D measurement device sending TCP/XML', sensorPort: 'Sensor port', sensorPortHelp: 'TCP port for Sensor events', cameraUrl: 'Camera / LPR URL', cameraUrlHelp: 'URL used to retrieve vehicle and plate images', overviewSnapshot: 'Enable overview snapshot', overviewHelp: 'Capture a full-vehicle image on transit_begin, separately from LPR', overviewCameraUrl: 'Overview camera URL', overviewCameraHelp: 'Store this lane’s image under public/overview/images/.../Lane', overviewDelay: 'Overview delay (ms)', overviewDelayHelp: 'Delay 0–10000 ms so the vehicle is centered in the image', pcdUrl: 'PCD server URL', pcdUrlHelp: 'Sensor HTTP URL used to find or download point-cloud files', classIds: 'Vehicle class IDs', classIdsHelp: 'Vehicle class IDs accepted by this lane, separated by commas', save: 'Save', remove: 'Remove lane', cancelLane: 'Cancel new lane', noteTitle: 'Usage note', note: 'Changing the Sensor IP, Port, Camera or PCD is saved immediately, but the backend must restart to create a new Sensor connection', realValue: 'Current value', saving: 'Saving…', saved: 'Saved', loadFailed: 'Unable to load settings', validation: 'Please check the configuration values', minimumLane: 'At least one saved lane must remain', confirmRemove: 'Confirm removal', removeImpact: 'After restart, the system will stop receiving data from this lane', confirmStation: 'Confirm station identity for new transactions?', stationSaved: 'Station data saved. New transactions will use these values immediately'
    },
    pointCloud: { tools: 'Point-cloud tools', fit: 'Fit point cloud to view', zoomIn: 'Zoom in', zoomOut: 'Zoom out', reset: 'Reset point-cloud view', fullscreen: 'Open point-cloud view in full screen', heightLegend: 'Point-cloud height colors', lowHigh: 'Low → high', calculating: 'Calculating bounding box…', noData: 'No point-cloud data', fallback: 'Showing fallback image', view: 'Point-cloud views', isometric: 'Isometric', oblique: 'Oblique projection', obliqueShort: 'OBLQ', top: 'Top', front: 'Front', side: 'Side', resetTop: 'Reset', loading: 'Building 3D model…', drag: 'Drag to rotate', pan: 'Right-click to pan', scroll: 'Hold Alt and scroll to zoom', orthographic: 'Orthographic · preserves proportions', inspection: '3D POINT-CLOUD INSPECTION', close: 'Close', displayMode: 'Display mode', measurement: 'Measurement', realistic: 'Realistic', views: 'Standard views', cameraSide: 'Camera side', frontSide: 'Front of vehicle', rearSide: 'Rear of vehicle', cameraTools: 'Camera tools', iso: 'Isometric', home: 'Reset camera', loadError: 'Unable to load point-cloud data', fullscreenUnavailable: 'Full-screen mode is not available in this browser', webglFallback: 'WebGL is not available on this device. Showing the 2D fallback.', building3d: 'Building 3D model…', webgl3d: '3D WebGL', canvasFallback: '2D Canvas', height: 'Height', forward: 'Vehicle direction', interaction3d: 'Drag to rotate · Right-click to pan · Scroll to zoom', interaction2d: 'Choose a view · Press +/− to zoom' },
    loginPreview: { console: 'System capability preview', demo: 'DEMO DATA', detected: 'Example license plate', length: 'Length', width: 'Width', height: 'Height', speed: 'Speed', metrics: 'Vehicle measurements', dimensionTitle: '3D Vehicle Dimension Measurement System', dimensionSubtitle: 'For efficient highway network operations', live: 'LIVE', dimensionMap: 'DIMENSION MAP', demoVehicle: '3D SENSOR · DEMO VEHICLE', detection: 'REAL-TIME DETECTION', measurement: '3D MEASUREMENT', storage: 'SECURE STORAGE', analytics: 'DATA ANALYTICS', province: 'Bangkok' },
    profile: { operator: 'Operator', accountSettings: 'Account settings' },
  },
};

// Keep newly added UI copy available in both locales even when the legacy
// dictionaries above are intentionally kept compact.
translations.en.common.skipToContent = 'Skip to main content';
translations.en.common.degraded = 'Degraded';
translations.th.common.degraded = 'ต้องตรวจสอบ';
translations.en.reports.export = 'Export CSV';
translations.en.reports.exporting = 'Exporting…';
translations.en.reports.insights = 'Insights';
translations.en.reports.dailyTrend = 'Daily trend';
translations.en.reports.laneCount = 'lanes';
translations.en.reports.ftpClassCode = 'Sensor class code';
translations.en.settings.detailedClassCode = 'Detailed Sensor class code';
translations.en.settings.detailedClassCodeHelp = 'Optional detailed class codes, for example 500, 525, 528. Leave empty to keep legacy class_id filtering';
translations.en.settings.expectedDirection = 'Expected Sensor direction';
translations.en.settings.expectedDirectionHelp = 'Optional raw Sensor direction such as I or O. Leave empty until the normal direction for this Lane is confirmed';
translations.th.settings.classIdsHelp = 'เลือกประเภทรถที่เลนนี้ยอมรับได้มากกว่า 1 รายการ';
translations.th.settings.detailedClassCodeHelp = 'เลือกได้หลายรหัส หากไม่เลือกจะใช้การกรองด้วยรหัสประเภทรถเดิม';
translations.th.settings.expectedDirectionHelp = 'เลือกทิศทางปกติของ Sensor เพื่อช่วยตรวจจับรถวิ่งย้อนทิศ';
translations.en.settings.classIdsHelp = 'Select one or more vehicle classes accepted by this lane';
translations.en.settings.detailedClassCodeHelp = 'Select multiple codes; leave empty to filter by legacy class IDs';
translations.en.settings.expectedDirectionHelp = 'Choose the normal Sensor direction to help detect wrong-way vehicles';
translations.th.reports.subtitle = 'เลือกช่วงเวลาเพื่อตรวจสอบคุณภาพการอ่านป้ายทะเบียนจากข้อมูลธุรกรรมจริง';
translations.en.reports.subtitle = 'Choose a time range to review license plate reading quality from real transactions';
translations.th.statistics = {
  trafficTab: 'ปริมาณจราจร',
  classTab: 'ประเภทรถ',
  trafficEyebrow: 'สถิติการจราจร',
  trafficTitle: 'รายงานปริมาณจราจร',
  trafficSubtitle: 'สรุปจำนวนรถ แนวโน้มรายชั่วโมงหรือรายวัน เลน ประเภทรถ และคุณภาพข้อมูลในช่วงที่เลือก',
  classEyebrow: 'สถิติประเภทรถ',
  classTitle: 'รายงานประเภทยานพาหนะ',
  classSubtitle: 'แยกกลุ่มและรหัสประเภทรถจากข้อมูล Sensor/PCD พร้อมแสดงความครอบคลุมของข้อมูล',
  timezone: 'เขตเวลา',
  snapshot: 'จุดตัดข้อมูล',
  granularity: 'ความละเอียด',
  auto: 'อัตโนมัติตามช่วงเวลา',
  hour: 'รายชั่วโมง',
  day: 'รายวัน',
  month: 'รายเดือน',
  totalClassified: 'รายการทั้งหมด',
  detailedCoverage: 'มีรหัสประเภทแบบละเอียด',
  legacyClass: 'ข้อมูลประเภทเดิม',
  legacyHint: 'ข้อมูลเก่าที่ยังไม่มีรหัสแบบละเอียด',
  unknownClass: 'ไม่ทราบประเภท',
  reviewClass: 'ควรตรวจสอบการจัดประเภท',
  groupBreakdown: 'สัดส่วนตามกลุ่ม',
  detailBreakdown: 'รายละเอียดรหัสประเภท',
  classCode: 'รหัสประเภท',
  source: 'แหล่งประเภท',
  group: 'กลุ่ม',
  stationId: 'รหัสสถานี เช่น 28',
  detailed: 'รหัสแบบละเอียด',
  legacy: 'ข้อมูลเดิม',
  unknown: 'ไม่ทราบ',
};
translations.en.statistics = {
  trafficTab: 'Traffic',
  classTab: 'Vehicle classes',
  trafficEyebrow: 'TRAFFIC STATISTICS',
  trafficTitle: 'Traffic volume report',
  trafficSubtitle: 'Summarize vehicle volume, hourly or daily trends, lanes, vehicle classes and data quality for the selected range',
  classEyebrow: 'VEHICLE CLASS STATISTICS',
  classTitle: 'Vehicle class report',
  classSubtitle: 'Break down Sensor/PCD vehicle groups and codes with explicit data coverage',
  timezone: 'Time zone',
  snapshot: 'Data snapshot',
  granularity: 'Granularity',
  auto: 'Automatic for range',
  hour: 'Hourly',
  day: 'Daily',
  month: 'Monthly',
  totalClassified: 'Total records',
  detailedCoverage: 'Detailed class coverage',
  legacyClass: 'Legacy class',
  legacyHint: 'Historical records without detailed codes',
  unknownClass: 'Unknown class',
  reviewClass: 'Classification needs review',
  groupBreakdown: 'Group breakdown',
  detailBreakdown: 'Class code detail',
  classCode: 'Class code',
  source: 'Class source',
  group: 'Group',
  stationId: 'Station ID, e.g. 28',
  detailed: 'Detailed code',
  legacy: 'Legacy data',
  unknown: 'Unknown',
};
Object.assign(translations.en.utility, {
  deviceSubtitle: 'Direct Sensor telemetry, recent artifact activity and service reachability are shown together', deviceSensor: '3D Sensor TCP', deviceOverview: 'Overview camera', processingTitle: 'PROCESSING RECOVERY', processing24h: 'Processing states in the last 24 hours', noProcessing: 'No processing activity recorded', laneTelemetry: 'SENSOR TELEMETRY', laneStatus: 'Live status by lane', connection: 'Connection', lastEvent: 'Last event', received: 'Events received', discards: 'Discarded transits', parseErrors: 'Stream errors', noLaneTelemetry: 'No Sensor telemetry has been recorded', sensorAnalytics: 'SENSOR DATA', sensorAnalytics24h: 'Additional Sensor measurements in the last 24 hours', avgGap: 'Avg gap (ms)', avgHeadway: 'Avg headway (ms)', avgOccupancy: 'Avg occupancy (ms)', avgReflectivity: 'Avg reflectivity', avgAxles: 'Avg axles', wrongWay: 'Wrong way', stopAndGo: 'Stop & go', heightAlarm: 'Height alarm', noSensorAnalytics: 'New Sensor fields will appear after transactions are processed by this version',
});
Object.assign(translations.th.utility, {
  deviceSubtitle: 'แสดงข้อมูลสถานะจากอุปกรณ์ตรวจวัดโดยตรง ร่วมกับกิจกรรมไฟล์ล่าสุดและสถานะบริการ', deviceSensor: 'อุปกรณ์ตรวจวัดสามมิติ (TCP)', deviceOverview: 'กล้องภาพรวม', processingTitle: 'การกู้คืนงานประมวลผล', processing24h: 'สถานะงานประมวลผลใน 24 ชั่วโมงล่าสุด', noProcessing: 'ยังไม่มีข้อมูลงานประมวลผล', laneTelemetry: 'สถานะอุปกรณ์ตรวจวัด', laneStatus: 'สถานะจริงแยกตามช่องจราจร', connection: 'การเชื่อมต่อ', lastEvent: 'เหตุการณ์ล่าสุด', received: 'เหตุการณ์ที่รับแล้ว', discards: 'รายการที่อุปกรณ์ยกเลิก', parseErrors: 'ข้อผิดพลาดของข้อมูลขาเข้า', noLaneTelemetry: 'ยังไม่มีข้อมูลสถานะจากอุปกรณ์ตรวจวัด', sensorAnalytics: 'ข้อมูลจากอุปกรณ์ตรวจวัด', sensorAnalytics24h: 'ข้อมูลวัดเพิ่มเติมใน 24 ชั่วโมงล่าสุด', avgGap: 'ช่วงว่างจากรถคันก่อนเฉลี่ย (มิลลิวินาที)', avgHeadway: 'ช่วงเวลาหัวรถถึงหัวรถเฉลี่ย (มิลลิวินาที)', avgOccupancy: 'เวลาครอบครองเขตตรวจจับเฉลี่ย (มิลลิวินาที)', avgReflectivity: 'ดัชนีการสะท้อนกลับเฉลี่ย', avgAxles: 'จำนวนเพลาเฉลี่ย', wrongWay: 'ย้อนศร', stopAndGo: 'หยุดแล้วเคลื่อนต่อ', heightAlarm: 'แจ้งเตือนความสูง', noSensorAnalytics: 'ข้อมูลใหม่จะแสดงเมื่อมีรถผ่านหลังใช้งานรุ่นนี้',
});
Object.assign(translations.en.live, {
  sensorGap: 'Time gap from previous vehicle',
  sensorHeadway: 'Front-to-front headway',
  sensorOccupancy: 'Detection-zone occupancy time',
  sensorReflectivity: 'Reflectivity index',
  sensorAxles: 'Axle count',
  meterUnit: 'm',
  secondUnit: 's',
  notReported: 'Not reported',
});
Object.assign(translations.th.live, {
  sensorGap: 'ช่วงว่างจากรถคันก่อน',
  sensorHeadway: 'ช่วงเวลาหัวรถถึงหัวรถ',
  sensorOccupancy: 'เวลาที่รถอยู่ในเขตตรวจจับ',
  sensorReflectivity: 'ดัชนีการสะท้อนกลับ',
  sensorAxles: 'จำนวนเพลา',
  meterUnit: 'เมตร',
  secondUnit: 'วินาที',
  notReported: 'ไม่มีข้อมูล',
});
translations.en.utility.healthy = 'Healthy';
translations.th.statistics.dataSource = 'แหล่งข้อมูลสถิติ';
translations.th.statistics.source_raw = 'ข้อมูลธุรกรรมโดยตรง';
translations.th.statistics.source_daily_summary = 'ข้อมูลสรุปรายวัน';
translations.en.statistics.dataSource = 'Statistics source';
translations.en.statistics.source_raw = 'Raw transactions';
translations.en.statistics.source_daily_summary = 'Daily summary';
translations.en.utility.degraded = 'Degraded';
translations.en.utility.unavailable = 'Unavailable';
translations.en.utility.socketConnected = 'Socket.IO client connected';
translations.en.utility.socketDisconnected = 'Socket.IO client disconnected';
translations.th.utility.healthy = 'ทำงานปกติ';
translations.th.utility.degraded = 'ต้องตรวจสอบ';
translations.th.utility.unavailable = 'ไม่พร้อมใช้งาน';
translations.th.utility.socketConnected = 'เชื่อมต่อ Socket.IO แล้ว';
translations.th.utility.socketDisconnected = 'Socket.IO หลุดการเชื่อมต่อ';
translations.th.overview.vehicleGroups = { bus: 'รถโดยสาร', 'light-vehicle': 'รถยนต์ขนาดเล็ก', motorcycle: 'รถจักรยานยนต์', 'non-motorized': 'ไม่ใช้เครื่องยนต์', 'non-vehicle': 'ไม่ใช่ยานพาหนะ', semitruck: 'รถกึ่งพ่วง', truck: 'รถบรรทุก', van: 'รถตู้', legacy: 'ข้อมูลประเภทรถเดิม', unknown: 'ไม่ทราบประเภท' };
translations.en.overview.vehicleGroups = { bus: 'Bus', 'light-vehicle': 'Light vehicle', motorcycle: 'Motorcycle', 'non-motorized': 'Non-motorized', 'non-vehicle': 'Non-vehicle', semitruck: 'Semitruck', truck: 'Truck', van: 'Van', legacy: 'Legacy class', unknown: 'Unknown vehicle class' };
translations.th.overview.rangeTitle = 'ภาพรวมสถิติ';
translations.th.overview.selectedRange = 'ในช่วงเวลาที่เลือก';
translations.th.overview.latestData = 'ข้อมูลล่าสุด';
translations.en.overview.rangeTitle = 'Statistics overview';
translations.en.overview.selectedRange = 'Selected time range';
translations.en.overview.latestData = 'Latest data';
translations.th.settings.connectionGroup = 'การเชื่อมต่อ Sensor';
translations.th.settings.connectionGroupHelp = 'กำหนดช่องทางรับข้อมูลจาก Sensor ของ Lane นี้';
translations.th.settings.sourceGroup = 'แหล่งข้อมูลภาพและ 3D';
translations.th.settings.sourceGroupHelp = 'กำหนด URL สำหรับภาพรถและ Point Cloud';
translations.th.settings.filterGroup = 'การคัดกรองประเภทรถ';
translations.th.settings.filterGroupHelp = 'เลือกเฉพาะประเภทที่ Lane นี้ต้องรับ';
translations.th.settings.advancedGroup = 'ตัวเลือกขั้นสูง';
translations.th.settings.advancedGroupHelp = 'ใช้เมื่อจำเป็นต้องกรองประเภทย่อยหรือกำหนดทิศทาง';
translations.en.settings.connectionGroup = 'Sensor connection';
translations.en.settings.connectionGroupHelp = 'Configure the Sensor connection for this Lane';
translations.en.settings.sourceGroup = 'Image and 3D sources';
translations.en.settings.sourceGroupHelp = 'Configure URLs for vehicle images and Point Cloud data';
translations.en.settings.filterGroup = 'Vehicle type filtering';
translations.en.settings.filterGroupHelp = 'Choose the vehicle types accepted by this Lane';
translations.en.settings.advancedGroup = 'Advanced options';
translations.en.settings.advancedGroupHelp = 'Use only when detailed filtering or direction detection is needed';
translations.th.settings.unsavedChanges = 'มีการแก้ไขที่ยังไม่ได้บันทึก';
translations.th.settings.loadingSettings = 'กำลังโหลดค่าตั้งค่าจากระบบ';
translations.th.settings.confirmReload = 'มีการแก้ไขที่ยังไม่ได้บันทึก ต้องการโหลดข้อมูลใหม่และทิ้งค่าที่แก้ไขหรือไม่';
translations.en.settings.unsavedChanges = 'You have unsaved changes';
translations.en.settings.loadingSettings = 'Loading settings from the system';
translations.en.settings.confirmReload = 'You have unsaved changes. Reload and discard them?';
translations.th.settings.saveAndRestart = 'บันทึกและ Restart API';
translations.th.settings.restartingApi = 'กำลัง Restart API…';
translations.th.settings.confirmRestart = 'ยืนยันบันทึกและ Restart API หรือไม่? ควรทำเมื่อไม่มีรถกำลังประมวลผล เพื่อไม่ให้ Transaction ถูกขัดจังหวะ';
translations.th.settings.restartComplete = 'บันทึกและ Restart API สำเร็จ ระบบใช้ค่ากล้องล่าสุดแล้ว';
translations.th.settings.restartFailed = 'บันทึกค่าแล้ว แต่ Restart API ไม่สำเร็จ กรุณาตรวจสอบ PM2 และลองใหม่';
translations.th.settings.restartHelp = 'ใช้ “บันทึกและ Restart API” ในช่วงที่ไม่มีรถผ่าน ระบบจะรอจนยืนยันว่า API process ใหม่ออนไลน์แล้ว';
translations.en.settings.saveAndRestart = 'Save and restart API';
translations.en.settings.restartingApi = 'Restarting API…';
translations.en.settings.confirmRestart = 'Save and restart the API? Do this only when no vehicle is being processed to avoid interrupting a transaction.';
translations.en.settings.restartComplete = 'Saved and restarted the API. The latest camera settings are active.';
translations.en.settings.restartFailed = 'Settings were saved, but the API did not restart. Check PM2 and try again.';
translations.en.settings.restartHelp = 'Use “Save and restart API” only when no vehicle is passing. The page waits until a new API process is confirmed online.';
translations.th.table.detailedClassCodeLabel = 'คลาสย่อย';
translations.en.table.detailedClassCodeLabel = 'Detailed class';

translations.th.measurements = {
  tab: 'สถิติการตรวจวัด', eyebrow: 'สถิติการตรวจวัดรถ', title: 'รายงานสถิติการตรวจวัด', subtitle: 'วิเคราะห์ความยาว ความกว้าง ความสูง และความเร็วตามช่วงเวลา เลน และประเภทรถ',
  length: 'ความยาว', width: 'ความกว้าง', height: 'ความสูง', speed: 'ความเร็ว', total: 'ธุรกรรมทั้งหมด', complete: 'ตรวจวัดครบ', incomplete: 'ข้อมูลไม่สมบูรณ์', coverage: 'ความครบถ้วน', selectedRange: 'เฉพาะช่วงเวลาที่เลือก', reviewDetails: 'กดดูรายละเอียดด้านล่าง', averageSpeed: 'ความเร็วเฉลี่ย', metricOverview: 'ภาพรวมตัววัด', primaryStats: 'ค่าสถิติหลัก', samples: 'ตัวอย่าง', average: 'ค่าเฉลี่ย', minimum: 'ต่ำสุด', maximum: 'สูงสุด', sampleCount: 'จำนวนตัวอย่าง', unit: 'หน่วย', metric: 'ตัววัด',
  distribution: 'การกระจายตัว', trend: 'แนวโน้มตามเวลา', byClass: 'แยกตามประเภทรถ', vehicleClasses: 'ประเภทรถ', byLane: 'แยกตามเลน', laneComparison: 'เปรียบเทียบเลน', class: 'ประเภทรถ', count: 'จำนวน', avgLength: 'ความยาวเฉลี่ย', avgWidth: 'กว้างเฉลี่ย', avgHeight: 'สูงเฉลี่ย', avgSpeed: 'ความเร็วเฉลี่ย',
  groupBy: 'จัดกลุ่มตาม', hour: 'รายชั่วโมง', day: 'รายวัน', month: 'รายเดือน', dataStatus: 'สถานะข้อมูล', status: 'สถานะ', zero: 'มีค่าศูนย์', missing: 'ไม่มีข้อมูล', invalid: 'ค่าผิดรูปแบบ', dataQuality: 'คุณภาพข้อมูล', issueBreakdown: 'รายการที่ต้องตรวจสอบ', detail: 'รายละเอียดข้อมูล', incompleteRecords: 'รายการข้อมูลไม่สมบูรณ์', noData: 'ไม่มีข้อมูลในช่วงเวลานี้', noIssueData: 'ไม่พบรายการที่ต้องตรวจสอบ', exportIssues: 'ส่งออกข้อมูลผิดปกติ', comparePrevious: 'เปรียบเทียบช่วงก่อนหน้า', comparison: 'เปรียบเทียบข้อมูล', previousPeriod: 'ช่วงเวลาก่อนหน้า', change: 'การเปลี่ยนแปลง', advanced: 'การวิเคราะห์ขั้นสูง', speedSizeRelationship: 'ความสัมพันธ์ความเร็วกับขนาดรถ', completeOnly: 'เฉพาะข้อมูลที่สมบูรณ์', relationship: 'ความสัมพันธ์', correlation: 'ค่าสหสัมพันธ์', speedLength: 'ความเร็วกับความยาว', speedWidth: 'ความเร็วกับความกว้าง', speedHeight: 'ความเร็วกับความสูง', sensorQuality: 'คุณภาพเซนเซอร์', issueRate: 'อัตราข้อมูลผิดปกติ', improved: 'ดีขึ้น', stable: 'คงที่', declined: 'ลดลง',
};
translations.en.measurements = {
  tab: 'Measurement stats', eyebrow: 'Vehicle measurement analytics', title: 'Measurement Statistics Report', subtitle: 'Analyze length, width, height and speed by time range, lane and vehicle class',
  length: 'Length', width: 'Width', height: 'Height', speed: 'Speed', total: 'All transactions', complete: 'Complete measurements', incomplete: 'Incomplete data', coverage: 'Coverage', selectedRange: 'Selected range only', reviewDetails: 'Open details below', averageSpeed: 'Average speed', metricOverview: 'Measurement overview', primaryStats: 'Primary statistics', samples: 'samples', average: 'Average', minimum: 'Minimum', maximum: 'Maximum', sampleCount: 'Sample count', unit: 'Unit', metric: 'Metric',
  distribution: 'Distribution', trend: 'Trend over time', byClass: 'By vehicle class', vehicleClasses: 'Vehicle classes', byLane: 'By lane', laneComparison: 'Lane comparison', class: 'Vehicle class', count: 'Count', avgLength: 'Avg length', avgWidth: 'Avg width', avgHeight: 'Avg height', avgSpeed: 'Avg speed',
  groupBy: 'Group by', hour: 'Hourly', day: 'Daily', month: 'Monthly', dataStatus: 'Data status', status: 'Status', zero: 'Zero value', missing: 'Missing value', invalid: 'Invalid value', dataQuality: 'Data quality', issueBreakdown: 'Items to review', detail: 'Measurement detail', incompleteRecords: 'Incomplete records', noData: 'No data in this time range', noIssueData: 'No items need review', exportIssues: 'Export issue records', comparePrevious: 'Compare previous period', comparison: 'Period comparison', previousPeriod: 'Previous period', change: 'Change', advanced: 'Advanced analytics', speedSizeRelationship: 'Speed and vehicle-size relationship', completeOnly: 'Complete records only', relationship: 'Relationship', correlation: 'Correlation', speedLength: 'Speed vs length', speedWidth: 'Speed vs width', speedHeight: 'Speed vs height', sensorQuality: 'Sensor quality', issueRate: 'Issue rate', improved: 'Improved', stable: 'Stable', declined: 'Declined',
};

translations.th.reports.printEyebrow = 'จัดพิมพ์รายงาน';
translations.th.reports.printTitle = 'จัดพิมพ์รายงานปริมาณจราจร';
translations.th.reports.printSubtitle = 'เลือกข้อมูลและรูปแบบเอกสารก่อนพิมพ์หรือบันทึกเป็น PDF';
translations.th.reports.preparePrint = 'จัดพิมพ์รายงาน';
translations.th.reports.backToReport = 'กลับหน้ารายงาน';
translations.th.reports.printNow = 'พิมพ์ / บันทึก PDF';
translations.th.reports.printScope = 'ขอบเขตข้อมูล';
translations.th.reports.printAll = 'ทั้งหมดตามตัวกรอง';
translations.th.reports.printSelected = 'เฉพาะที่เลือก';
translations.th.reports.printLayout = 'รูปแบบเอกสาร';
translations.th.reports.printTable = 'แบบตาราง';
translations.th.reports.printDetail = 'แบบรายละเอียด';
translations.th.reports.printBoth = 'ตาราง + รายละเอียด';
translations.th.reports.selectedCount = 'รายการที่เลือก';
translations.th.reports.selectPage = 'เลือกข้อมูลในหน้านี้ทั้งหมด';
translations.th.reports.selectVehicle = 'เลือกรถ';
translations.th.reports.printLoading = 'กำลังเตรียมข้อมูลสำหรับพิมพ์…';
translations.th.reports.printEmpty = 'ไม่พบข้อมูลสำหรับพิมพ์';

translations.en.reports.printEyebrow = 'REPORT PRINTING';
translations.en.reports.printTitle = 'Prepare traffic report';
translations.en.reports.printSubtitle = 'Choose the records and document layout before printing or saving as PDF';
translations.en.reports.preparePrint = 'Prepare print';
translations.en.reports.backToReport = 'Back to report';
translations.en.reports.printNow = 'Print / Save PDF';
translations.en.reports.printScope = 'Record scope';
translations.en.reports.printAll = 'All filtered results';
translations.en.reports.printSelected = 'Selected records';
translations.en.reports.printLayout = 'Document layout';
translations.en.reports.printTable = 'Table';
translations.en.reports.printDetail = 'Detailed records';
translations.en.reports.printBoth = 'Table + details';
translations.en.reports.selectedCount = 'selected';
translations.en.reports.selectPage = 'Select all records on this page';
translations.en.reports.selectVehicle = 'Select vehicle';
translations.en.reports.printLoading = 'Preparing records for printing…';
translations.en.reports.printEmpty = 'No records are available to print';
translations.th.nav.printReports = 'จัดพิมพ์รายงาน';
translations.en.nav.printReports = 'Print reports';

translations.th.transactions.newDataAvailable = '\u0e21\u0e35\u0e02\u0e49\u0e2d\u0e21\u0e39\u0e25\u0e43\u0e2b\u0e21\u0e48 \u00b7 \u0e44\u0e1b\u0e2b\u0e19\u0e49\u0e32\u0e25\u0e48\u0e32\u0e2a\u0e38\u0e14';
translations.en.transactions.newDataAvailable = 'New data available · Go to latest';

const LanguageContext = createContext(null);

export function getLocale(lang) { return lang === 'en' ? 'en-US' : 'th-TH'; }

export function formatNumber(value, lang) {
  return Number(value).toLocaleString(getLocale(lang));
}

export function formatDateTime(value, lang) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString(getLocale(lang), { timeZone: 'Asia/Bangkok' });
}

export function formatTime(value, lang) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleTimeString(getLocale(lang), { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Asia/Bangkok' });
}

export function LanguageProvider({ children }) {
  // Keep the first render deterministic for SSR. The saved preference is
  // restored after mount so server HTML and client HTML hydrate identically.
  const [lang, setLang] = useState('th');
  const [languageReady, setLanguageReady] = useState(false);

  useEffect(() => {
    if (!languageReady) {
      const stored = window.localStorage.getItem('3d-scanner-language');
      if (stored === 'en' || stored === 'th') setLang(stored);
      setLanguageReady(true);
      return;
    }
    window.localStorage.setItem('3d-scanner-language', lang);
    document.documentElement.lang = lang;
  }, [lang, languageReady]);

  const value = useMemo(() => {
    const dictionary = translations[lang] || translations.th;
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
      <span className="language-switch__icon" aria-hidden="true">
        <AppIcon name="globe" size={16} />
      </span>
      <button type="button" className={lang === 'th' ? 'is-active' : ''} onClick={() => changeLanguage('th')} aria-pressed={lang === 'th'}>
        {t('common.thai')}
      </button>
      <button type="button" className={lang === 'en' ? 'is-active' : ''} onClick={() => changeLanguage('en')} aria-pressed={lang === 'en'}>
        {t('common.english')}
      </button>
    </div>
  );
}

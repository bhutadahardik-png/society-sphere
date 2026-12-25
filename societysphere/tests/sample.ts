import type { Database, Role, Row, Text, User } from '../src/types';
import { day, month } from '../src/utils/format';

const L = (en: string, hi: string, mr: string): Text => ({ en, hi, mr });
const ids = (prefix: string, rows: object[]): Row[] => rows.map((r, i) => ({ id: `${prefix}-${101 + i}`, ...r }));

export const DEMO_PASSWORD = 'Demo@123';
export const demoAccounts: { role: Role; email: string; name: string; flatId?: string }[] = [
  { role: 'secretary', email: 'secretary@demo.in', name: 'Suresh Kulkarni' },
  { role: 'treasurer', email: 'treasurer@demo.in', name: 'Neha Joshi' },
  { role: 'committee', email: 'committee@demo.in', name: 'Vikram Shinde' },
  { role: 'watchman', email: 'watchman@demo.in', name: 'Ramesh Pawar' },
  { role: 'resident', email: 'resident@demo.in', name: 'Priya Sharma', flatId: 'A-101' },
];

const NAMES = ['Priya Sharma', 'Amit Deshmukh', 'Sneha Patil', 'Rahul Verma', 'Kavita Iyer', 'Vikram Shinde', 'Anjali Gupta', 'Manoj Nair', 'Pooja Kale', 'Imran Shaikh', 'Deepak Mehta', 'Swati Bhosale', 'Nitin Chavan', 'Farah Khan', 'Gaurav Joshi', 'Meera Pillai'];

export function createSeed(): Database {
  const flats: Row[] = [];
  ['A', 'B', 'C'].forEach((wing, w) => {
    for (let floor = 1; floor <= 8; floor++) {
      for (let unit = 1; unit <= 4; unit++) {
        const n = w * 32 + (floor - 1) * 4 + unit - 1;
        const vacant = n % 11 === 5;
        const number = `${floor}0${unit}`;
        flats.push({
          id: `${wing}-${number}`, wing, floor, number, status: vacant ? 'vacant' : 'occupied',
          area: unit % 2 ? 850 : 1150, flatType: unit % 2 ? '1BHK' : '2BHK',
          attention: n % 29 === 7, ownerName: vacant ? '' : NAMES[n % NAMES.length],
        });
      }
    }
  });
  const occupied = flats.filter((f) => f.status === 'occupied');

  occupied.forEach((f, i) => { f.ownerPhone = `98${String(20000000 + i * 137913).slice(0, 8)}`; });

  const residents = occupied.slice(0, 40).map((f, i) => ({
    id: `RES-${101 + i}`, name: f.ownerName, flatId: f.id, residentType: i % 4 === 3 ? 'tenant' : 'owner',
    phone: f.ownerPhone, email: `flat${f.id.toLowerCase().replace('-', '')}@example.com`,
    moveInDate: day(-900 + i * 13),
  }));

  const bills: Row[] = [];
  const payments: Row[] = [];
  occupied.forEach((f, i) => {
    [-2, -1, 0].forEach((offset) => {
      const unpaid = offset === 0 ? i % 3 === 0 : offset === -1 && i % 13 === 0;
      const id = `BILL-${month(offset)}-${f.id}`;
      const amount = f.flatType === '2BHK' ? 3200 : 2400;
      bills.push({ id, flatId: f.id, month: month(offset), amount, dueDate: `${month(offset)}-25`, status: unpaid ? (offset < 0 ? 'overdue' : 'pending') : 'paid' });
      if (!unpaid && i < 14) {
        payments.push({ id: `PAY-${1000 + payments.length}`, billId: id, flatId: f.id, amount, mode: ['upi', 'bank', 'cheque', 'cash'][i % 4], reference: `DEMO${48210 + payments.length}`, date: `${month(offset)}-08`, status: 'verified' });
      }
    });
  });

  const users: User[] = demoAccounts.map((a, i) => ({ id: `U-${i + 1}`, ...a, password: DEMO_PASSWORD, phone: `900000000${i}`, status: 'active' }));
  users.push({ id: 'U-6', name: 'Karan Malhotra', email: 'karan@example.com', password: DEMO_PASSWORD, role: 'resident', flatId: 'B-302', phone: '9011122233', status: 'pending' });

  return {
    me: [],
    users: users as unknown as Row[],
    flats,
    residents,
    family: ids('FAM', [
      { name: 'Rohan Sharma', flatId: 'A-101', relation: 'spouse', phone: '9822012345' },
      { name: 'Anaya Sharma', flatId: 'A-101', relation: 'child', phone: '' },
      { name: 'Meena Deshmukh', flatId: 'A-102', relation: 'parent', phone: '9822054321' },
    ]),
    bills,
    payments,
    complaints: ids('CMP', [
      { to: 'secretary', flatId: 'A-101', title: L('Water leakage in bathroom ceiling', 'बाथरूम की छत से पानी का रिसाव', 'बाथरूमच्या छतातून पाणी गळती'), category: 'plumbing', description: L('Water drips continuously from the ceiling since yesterday.', 'कल से छत से लगातार पानी टपक रहा है।', 'कालपासून छतातून सतत पाणी टपकत आहे.'), priority: 'high', status: 'in_progress', date: day(-2) },
      { to: 'secretary', flatId: 'A-103', title: L('Corridor light not working', 'गलियारे की बत्ती खराब है', 'पॅसेजमधील दिवा बंद आहे'), category: 'electrical', description: L('The first floor corridor light is off.', 'पहली मंज़िल के गलियारे की बत्ती बंद है।', 'पहिल्या मजल्यावरील पॅसेजचा दिवा बंद आहे.'), priority: 'medium', status: 'open', date: day(-1) },
      { to: 'secretary', flatId: 'B-204', title: L('Lift stops between floors', 'लिफ्ट मंज़िलों के बीच रुक जाती है', 'लिफ्ट मजल्यांच्या मध्ये थांबते'), category: 'lift', description: L('Wing B lift stopped twice today.', 'बी विंग की लिफ्ट आज दो बार रुकी।', 'बी विंगची लिफ्ट आज दोनदा थांबली.'), priority: 'high', status: 'in_progress', date: day(-3) },
      { to: 'secretary', flatId: 'A-101', title: L('Garbage not collected', 'कचरा नहीं उठाया गया', 'कचरा उचलला नाही'), category: 'cleaning', description: L('Garbage was not picked up this morning.', 'आज सुबह कचरा नहीं उठाया गया।', 'आज सकाळी कचरा उचलला गेला नाही.'), priority: 'low', status: 'resolved', date: day(-9), workNote: L('Collection schedule corrected.', 'कचरा उठाने का समय ठीक किया गया।', 'कचरा उचलण्याची वेळ दुरुस्त केली.') },
      { to: 'secretary', flatId: 'A-101', title: L('Main gate left open at night', 'रात में मुख्य द्वार खुला रहा', 'रात्री मुख्य प्रवेशद्वार उघडे राहिले'), category: 'security', description: L('The gate was open after 11 PM yesterday.', 'कल रात 11 बजे के बाद गेट खुला था।', 'काल रात्री ११ नंतर गेट उघडे होते.'), priority: 'medium', status: 'open', date: day(-1) },
    ]),
    visitors: ids('VIS', [
      { name: 'City Courier', phone: '9890077889', purpose: 'delivery', flatId: 'A-101', date: day(-1), time: '12:10', vehicle: 'MH12ZX9001', status: 'exited', entryAt: '12:12', exitAt: '12:20' },
      { name: 'Anil Electricals', phone: '9890099887', purpose: 'service', flatId: 'A-102', date: day(), time: '10:00', vehicle: '', status: 'inside', entryAt: '10:04' },
    ]),
    expenses: ids('EXP', [-5, -4, -3, -2, -1, 0].flatMap((m, i) => [
      { title: L('Security agency charges', 'सुरक्षा एजेंसी शुल्क', 'सुरक्षा एजन्सी शुल्क'), category: 'security', amount: 68000 + i * 500, date: `${month(m)}-05`, status: 'approved' },
      { title: L('Common area electricity', 'साझा क्षेत्र की बिजली', 'सामायिक भागाची वीज'), category: 'electrical', amount: 31000 + (i % 3) * 2600, date: `${month(m)}-12`, status: 'approved' },
      { title: L('Cleaning services', 'सफ़ाई सेवाएँ', 'स्वच्छता सेवा'), category: 'cleaning', amount: 22000, date: `${month(m)}-18`, status: 'approved' },
      ...(m === 0 ? [{ title: L('Lift motor repair', 'लिफ्ट मोटर की मरम्मत', 'लिफ्ट मोटर दुरुस्ती'), category: 'lift', amount: 18500, date: `${month()}-01`, status: 'pending' }] : []),
    ])),
    notices: ids('NTC', [
      { title: L('Annual General Meeting', 'वार्षिक आम सभा', 'वार्षिक सर्वसाधारण सभा'), body: L('The AGM will be held in the community hall on Sunday at 10 AM.', 'आम सभा रविवार सुबह 10 बजे सामुदायिक भवन में होगी।', 'सभा रविवारी सकाळी १० वाजता सामुदायिक सभागृहात होईल.'), category: 'meeting', date: day(-1) },
      { title: L('Water supply interruption', 'पानी की आपूर्ति बंद रहेगी', 'पाणीपुरवठा बंद राहील'), body: L('Water will be off from 11 AM to 2 PM tomorrow for tank cleaning.', 'टंकी की सफ़ाई के लिए कल 11 से 2 बजे तक पानी बंद रहेगा।', 'टाकी स्वच्छतेसाठी उद्या ११ ते २ पाणी बंद राहील.'), category: 'maintenance', date: day(-3) },
    ]),
    bookings: ids('BKG', [
      { facility: 'hall', date: day(5), slot: 'evening', flatId: 'A-101', occasion: 'birthday', status: 'approved' },
      { facility: 'clubhouse', date: day(8), slot: 'morning', flatId: 'A-102', occasion: 'family', status: 'pending' },
    ]),
    polls: ids('POL', [
      {
        question: L('When should the water tank be cleaned?', 'पानी की टंकी कब साफ़ की जाए?', 'पाण्याची टाकी कधी साफ करावी?'),
        options: [L('Saturday', 'शनिवार', 'शनिवार'), L('Sunday', 'रविवार', 'रविवार')],
        closes: day(10), date: day(-1), votes: { 'A-102': 1, 'A-103': 0, 'A-104': 1 },
      },
    ]),
    parking: ids('PRK', [
      { parkingSlot: 'P-01', flatId: 'A-101', vehicleType: 'car', vehicleNo: 'MH12AB1234' },
      { parkingSlot: 'P-02', flatId: 'A-101', vehicleType: 'bike', vehicleNo: 'MH12CD5678' },
      { parkingSlot: 'P-03', flatId: 'A-102', vehicleType: 'car', vehicleNo: 'MH14EF4321' },
    ]),
    documents: ids('DOC', [
      { title: L('Society rules', 'सोसायटी के नियम', 'सोसायटीचे नियम'), category: 'rules', writtenBy: 'secretary', status: 'approved', body: L('Keep common areas clean. No loud music after 10 PM. Park only in your own slot.', 'साझा जगह साफ़ रखें। रात 10 बजे के बाद तेज़ संगीत न बजाएँ। केवल अपनी पार्किंग में गाड़ी लगाएँ।', 'सामायिक जागा स्वच्छ ठेवा. रात्री १० नंतर मोठ्याने संगीत लावू नका. फक्त आपल्या जागेत वाहन लावा.'), date: day(-40) },
      { title: L('Minutes of last meeting', 'पिछली बैठक का विवरण', 'मागील सभेचे इतिवृत्त'), category: 'minutes', writtenBy: 'secretary', status: 'approved', body: L('Lift repair was approved. Tank cleaning will be done every three months.', 'लिफ्ट मरम्मत मंज़ूर हुई। टंकी हर तीन महीने में साफ़ होगी।', 'लिफ्ट दुरुस्ती मंजूर झाली. टाकी दर तीन महिन्यांनी साफ केली जाईल.'), date: day(-20) },
    ]),
    notifications: ids('NTF', [
      { to: 'resident', key: 'billReady', module: 'maintenance', date: day(-1), readBy: [] },
      { to: 'secretary', key: 'newRegistration', module: 'residents', date: day(), readBy: [] },
      { to: 'treasurer', key: 'paymentSubmitted', module: 'maintenance', date: day(), readBy: [] },
    ]),
  };
}

import type { Database, Role, Row, Text, User } from '../types';
import { day, month } from '../utils/format';

const L = (en: string, hi: string, mr: string): Text => ({ en, hi, mr });
const ids = (prefix: string, rows: object[]): Row[] => rows.map((r, i) => ({ id: `${prefix}-${101 + i}`, ...r }));

export const DEMO_PASSWORD = 'Demo@123';
export const demoAccounts: { role: Role; email: string; name: string; flatId?: string }[] = [
  { role: 'superAdmin', email: 'superadmin@demo.in', name: 'Aditi Rao' },
  { role: 'admin', email: 'admin@demo.in', name: 'Suresh Kulkarni' },
  { role: 'resident', email: 'resident@demo.in', name: 'Priya Sharma', flatId: 'A-101' },
  { role: 'security', email: 'guard@demo.in', name: 'Ramesh Pawar' },
  { role: 'staff', email: 'staff@demo.in', name: 'Santosh Jadhav' },
  { role: 'accountant', email: 'accounts@demo.in', name: 'Neha Joshi' },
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

  const residents = occupied.slice(0, 40).map((f, i) => ({
    id: `RES-${101 + i}`, name: f.ownerName, flatId: f.id, residentType: i % 4 === 3 ? 'tenant' : 'owner',
    phone: `98${String(20000000 + i * 137913).slice(0, 8)}`, email: `flat${f.id.toLowerCase().replace('-', '')}@example.com`,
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
  users.push({ id: 'U-7', name: 'Karan Malhotra', email: 'karan@example.com', password: DEMO_PASSWORD, role: 'resident', flatId: 'B-302', phone: '9011122233', status: 'pending' });

  return {
    users: users as unknown as Row[],
    societies: ids('SOC', [
      { name: 'Green Valley Residency', city: 'Pune', flats: 96, adminName: 'Suresh Kulkarni', registered: day(-620), status: 'active' },
      { name: 'Lakeview Heights', city: 'Nashik', flats: 140, adminName: 'Ritu Agarwal', registered: day(-410), status: 'active' },
      { name: 'Sunrise Enclave', city: 'Nagpur', flats: 64, adminName: 'Mahesh Thakur', registered: day(-300), status: 'inactive' },
      { name: 'Orchid Meadows', city: 'Mumbai', flats: 210, adminName: 'Zoya Merchant', registered: day(-180), status: 'active' },
      { name: 'Silver Oak Towers', city: 'Pune', flats: 120, adminName: 'Ajay Sane', registered: day(-4), status: 'pending' },
      { name: 'Palm Grove Society', city: 'Kolhapur', flats: 48, adminName: 'Leena Dixit', registered: day(-1), status: 'pending' },
    ]),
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
      { flatId: 'A-101', title: L('Water leakage in bathroom ceiling', 'बाथरूम की छत से पानी का रिसाव', 'बाथरूमच्या छतातून पाणी गळती'), category: 'plumbing', description: L('Water drips continuously from the ceiling since yesterday.', 'कल से छत से लगातार पानी टपक रहा है।', 'कालपासून छतातून सतत पाणी टपकत आहे.'), priority: 'high', status: 'assigned', assignedTo: 'Santosh Jadhav', date: day(-2) },
      { flatId: 'A-103', title: L('Corridor light not working', 'गलियारे की बत्ती खराब है', 'पॅसेजमधील दिवा बंद आहे'), category: 'electrical', description: L('The first floor corridor light is off.', 'पहली मंज़िल के गलियारे की बत्ती बंद है।', 'पहिल्या मजल्यावरील पॅसेजचा दिवा बंद आहे.'), priority: 'medium', status: 'open', assignedTo: '', date: day(-1) },
      { flatId: 'B-204', title: L('Lift stops between floors', 'लिफ्ट मंज़िलों के बीच रुक जाती है', 'लिफ्ट मजल्यांच्या मध्ये थांबते'), category: 'lift', description: L('Wing B lift stopped twice today.', 'बी विंग की लिफ्ट आज दो बार रुकी।', 'बी विंगची लिफ्ट आज दोनदा थांबली.'), priority: 'high', status: 'in_progress', assignedTo: 'Santosh Jadhav', date: day(-3) },
      { flatId: 'A-101', title: L('Garbage not collected', 'कचरा नहीं उठाया गया', 'कचरा उचलला नाही'), category: 'cleaning', description: L('Garbage was not picked up this morning.', 'आज सुबह कचरा नहीं उठाया गया।', 'आज सकाळी कचरा उचलला गेला नाही.'), priority: 'low', status: 'resolved', assignedTo: 'Santosh Jadhav', date: day(-9), workNote: L('Collection schedule corrected.', 'कचरा उठाने का समय ठीक किया गया।', 'कचरा उचलण्याची वेळ दुरुस्त केली.') },
    ]),
    visitors: ids('VIS', [
      { name: 'Sunil Kamble', phone: '9890011223', visitorType: 'guest', flatId: 'A-101', date: day(), time: '17:30', vehicle: 'MH12AB4521', status: 'expected', otp: '482913' },
      { name: 'QuickKart Delivery', phone: '9890044556', visitorType: 'delivery', flatId: 'B-204', date: day(), time: '11:05', vehicle: 'MH14CD7788', status: 'inside', otp: '117204', entryAt: '11:05' },
      { name: 'City Cab', phone: '9890077889', visitorType: 'cab', flatId: 'C-303', date: day(), time: '09:10', vehicle: 'MH12ZX9001', status: 'exited', otp: '550182', entryAt: '09:10', exitAt: '09:18' },
      { name: 'Anil Electricals', phone: '9890099887', visitorType: 'service', flatId: 'A-102', date: day(-1), time: '15:00', vehicle: '', status: 'exited', otp: '662031', entryAt: '15:02', exitAt: '16:40' },
    ]),
    parking: Array.from({ length: 30 }, (_, i) => {
      const kind = i >= 24 ? 'visitor' : i >= 20 ? 'ev' : 'resident';
      const taken = i % 4 !== 3 && (kind === 'resident' || i % 2 === 0);
      return { id: `P-${String(i + 1).padStart(2, '0')}`, kind, status: taken ? 'occupied' : 'available', flatId: taken ? occupied[i === 0 ? 0 : i * 2].id : '', vehicle: taken ? `MH12${'KLMNPQ'[i % 6]}R${1200 + i * 73}` : '', vehicleType: taken ? (i % 5 === 2 ? 'bike' : 'car') : '' };
    }),
    facilities: [
      { id: 'clubhouse', capacity: 60, charge: 1500 },
      { id: 'gym', capacity: 15, charge: 0 },
      { id: 'pool', capacity: 20, charge: 100 },
      { id: 'hall', capacity: 150, charge: 3000 },
    ],
    bookings: ids('BKG', [
      { facility: 'hall', flatId: 'A-101', date: day(6), slot: 'evening', guests: 80, charge: 3000, status: 'approved' },
      { facility: 'clubhouse', flatId: 'B-204', date: day(3), slot: 'morning', guests: 25, charge: 1500, status: 'pending' },
      { facility: 'pool', flatId: 'C-103', date: day(1), slot: 'afternoon', guests: 4, charge: 100, status: 'pending' },
    ]),
    staff: ids('STF', [
      { name: 'Santosh Jadhav', job: 'maintenance', phone: '9765011111', shift: 'morning', salary: 18000, status: 'active' },
      { name: 'Ramesh Pawar', job: 'security', phone: '9765022222', shift: 'evening', salary: 17000, status: 'active' },
      { name: 'Lata More', job: 'housekeeping', phone: '9765033333', shift: 'morning', salary: 14000, status: 'active' },
      { name: 'Dinesh Gaikwad', job: 'gardener', phone: '9765044444', shift: 'morning', salary: 13000, status: 'inactive' },
    ]),
    attendance: ids('ATT', [1, 2, 3].flatMap((d) => ['Santosh Jadhav', 'Ramesh Pawar', 'Lata More'].map((staffName, i) => ({ staffName, date: day(-d), checkIn: i === 2 && d === 2 ? '' : '08:55', checkOut: i === 2 && d === 2 ? '' : '17:10', status: i === 2 && d === 2 ? 'leave' : 'present' })))),
    leaves: ids('LV', [{ staffName: 'Santosh Jadhav', from: day(8), to: day(9), reason: L('Family function', 'पारिवारिक कार्यक्रम', 'कौटुंबिक कार्यक्रम'), status: 'pending' }]),
    tasks: ids('TSK', [
      { title: L('Clean overhead water tank', 'ऊपर की पानी की टंकी साफ़ करें', 'वरची पाण्याची टाकी स्वच्छ करा'), assignedTo: 'Santosh Jadhav', date: day(), time: '10:00', priority: 'high', status: 'pending' },
      { title: L('Check parking area lights', 'पार्किंग की बत्तियाँ जाँचें', 'पार्किंगमधील दिवे तपासा'), assignedTo: 'Santosh Jadhav', date: day(), time: '14:00', priority: 'medium', status: 'in_progress' },
      { title: L('Service garden water pump', 'बगीचे के पंप की सर्विस करें', 'बागेतील पंपाची सर्व्हिस करा'), assignedTo: 'Santosh Jadhav', date: day(-1), time: '11:00', priority: 'low', status: 'completed' },
    ]),
    vendors: ids('VEN', [
      { name: 'Shree Water Suppliers', service: 'water', phone: '9850012121', rating: 4, status: 'active' },
      { name: 'SafeLift Services', service: 'lift', phone: '9850023232', rating: 5, status: 'active' },
      { name: 'CleanPro Facility', service: 'cleaning', phone: '9850034343', rating: 4, status: 'active' },
      { name: 'Volt Electricals', service: 'electrical', phone: '9850045454', rating: 3, status: 'inactive' },
    ]),
    invoices: ids('INV', [
      { vendor: 'SafeLift Services', amount: 18500, date: day(-6), status: 'pending' },
      { vendor: 'Shree Water Suppliers', amount: 7200, date: day(-12), status: 'approved' },
      { vendor: 'CleanPro Facility', amount: 22000, date: day(-30), status: 'paid' },
    ]),
    expenses: ids('EXP', [-5, -4, -3, -2, -1, 0].flatMap((m, i) => [
      { title: L('Security agency charges', 'सुरक्षा एजेंसी शुल्क', 'सुरक्षा एजन्सी शुल्क'), category: 'security', amount: 68000 + i * 500, date: `${month(m)}-05`, status: 'approved' },
      { title: L('Common area electricity', 'साझा क्षेत्र की बिजली', 'सामायिक भागाची वीज'), category: 'electrical', amount: 31000 + (i % 3) * 2600, date: `${month(m)}-12`, status: 'approved' },
      { title: L('Cleaning services', 'सफ़ाई सेवाएँ', 'स्वच्छता सेवा'), category: 'cleaning', amount: 22000, date: `${month(m)}-18`, status: 'approved' },
      ...(m === 0 ? [{ title: L('Lift motor repair', 'लिफ्ट मोटर की मरम्मत', 'लिफ्ट मोटर दुरुस्ती'), category: 'lift', amount: 18500, date: `${month()}-01`, status: 'pending' }] : []),
    ])),
    budgets: ids('BUD', [
      { category: 'security', allocated: 450000 }, { category: 'electrical', allocated: 220000 },
      { category: 'cleaning', allocated: 150000 }, { category: 'lift', allocated: 90000 },
    ]),
    notices: ids('NTC', [
      { title: L('Annual General Meeting', 'वार्षिक आम सभा', 'वार्षिक सर्वसाधारण सभा'), body: L('The AGM will be held in the community hall on Sunday at 10 AM.', 'आम सभा रविवार सुबह 10 बजे सामुदायिक भवन में होगी।', 'सभा रविवारी सकाळी १० वाजता सामुदायिक सभागृहात होईल.'), category: 'meeting', date: day(-1) },
      { title: L('Water supply interruption', 'पानी की आपूर्ति बंद रहेगी', 'पाणीपुरवठा बंद राहील'), body: L('Water will be off from 11 AM to 2 PM tomorrow for tank cleaning.', 'टंकी की सफ़ाई के लिए कल 11 से 2 बजे तक पानी बंद रहेगा।', 'टाकी स्वच्छतेसाठी उद्या ११ ते २ पाणी बंद राहील.'), category: 'maintenance', date: day(-3) },
    ]),
    polls: [
      { id: 'POL-101', question: L('Should we install rooftop solar panels?', 'क्या छत पर सोलर पैनल लगाए जाएँ?', 'छतावर सोलर पॅनेल बसवावेत का?'), options: [{ label: L('Yes', 'हाँ', 'होय'), votes: 41 }, { label: L('No', 'नहीं', 'नाही'), votes: 9 }, { label: L('Need more details', 'और जानकारी चाहिए', 'अधिक माहिती हवी'), votes: 14 }], closes: day(10), status: 'open', voted: [] },
      { id: 'POL-102', question: L('Preferred gym timing', 'जिम का पसंदीदा समय', 'जिमची पसंतीची वेळ'), options: [{ label: L('5 AM – 10 PM', 'सुबह 5 – रात 10', 'पहाटे ५ – रात्री १०'), votes: 33 }, { label: L('6 AM – 11 PM', 'सुबह 6 – रात 11', 'सकाळी ६ – रात्री ११'), votes: 27 }], closes: day(-5), status: 'closed', voted: [] },
    ],
    documents: ids('DOC', [
      { title: L('Society bye-laws', 'सोसाइटी के उपनियम', 'सोसायटीचे उपविधी'), category: 'legal', date: day(-400), access: 'all', note: L('Rules that every member agrees to follow.', 'नियम जिनका हर सदस्य को पालन करना है।', 'प्रत्येक सदस्याने पाळायचे नियम.') },
      { title: L('Annual audit report', 'वार्षिक ऑडिट रिपोर्ट', 'वार्षिक लेखापरीक्षण अहवाल'), category: 'finance', date: day(-90), access: 'all', note: L('Summary of last year audited accounts.', 'पिछले साल के ऑडिट किए गए खातों का सारांश।', 'मागील वर्षाच्या तपासलेल्या हिशोबांचा सारांश.') },
      { title: L('Committee minutes', 'समिति बैठक का विवरण', 'समिती बैठकीचे इतिवृत्त'), category: 'minutes', date: day(-20), access: 'committee', note: L('Internal decisions of the committee.', 'समिति के आंतरिक निर्णय।', 'समितीचे अंतर्गत निर्णय.') },
    ]),
    alerts: ids('ALR', [{ title: L('Fire drill this Saturday', 'इस शनिवार फ़ायर ड्रिल', 'या शनिवारी अग्निशमन सराव'), message: L('Please assemble near the main gate when the alarm sounds.', 'अलार्म बजने पर मुख्य द्वार के पास इकट्ठा हों।', 'अलार्म वाजल्यावर मुख्य प्रवेशद्वाराजवळ जमा व्हा.'), severity: 'medium', date: day(-1), status: 'active' }]),
    contacts: ids('CON', [
      { name: L('Police', 'पुलिस', 'पोलीस'), phone: '112', kind: 'police' },
      { name: L('Fire brigade', 'अग्निशमन दल', 'अग्निशमन दल'), phone: '101', kind: 'fire' },
      { name: L('Ambulance', 'एम्बुलेंस', 'रुग्णवाहिका'), phone: '108', kind: 'medical' },
      { name: L('Main gate security', 'मुख्य द्वार सुरक्षा', 'मुख्य प्रवेशद्वार सुरक्षा'), phone: '9765022222', kind: 'security' },
    ]),
    helpers: ids('HLP', [
      { name: 'Sunita Waghmare', job: 'maid', phone: '9700011111', flats: 'A-101, A-102', verification: 'verified' },
      { name: 'Kamla Devi', job: 'cook', phone: '9700022222', flats: 'B-204', verification: 'verified' },
      { name: 'Prakash Salunke', job: 'driver', phone: '9700033333', flats: 'A-101', verification: 'pending' },
    ]),
    helpLogs: ids('LOG', [{ name: 'Sunita Waghmare', direction: 'entry', date: day(), time: '07:45' }, { name: 'Sunita Waghmare', direction: 'exit', date: day(), time: '09:30' }]),
    tankers: ids('TNK', [
      { vendor: 'Shree Water Suppliers', date: day(-2), litres: 10000, cost: 1800, status: 'received' },
      { vendor: 'Shree Water Suppliers', date: day(-9), litres: 10000, cost: 1800, status: 'received' },
      { vendor: 'Shree Water Suppliers', date: day(1), litres: 12000, cost: 2100, status: 'scheduled' },
    ]),
    utilities: ids('UTL', [-5, -4, -3, -2, -1, 0].flatMap((m, i) => [
      { kind: 'water', month: month(m), units: 410 + (i % 3) * 35, cost: 19000 + (i % 3) * 1500 },
      { kind: 'electricity', month: month(m), units: 3600 + (i % 4) * 190, cost: 31000 + (i % 3) * 2600 },
    ])),
    moves: ids('MOV', [
      { name: 'Karan Malhotra', flatId: 'B-302', direction: 'move_in', residentType: 'tenant', date: day(5), idProof: 'yes', agreement: 'yes', noc: 'no', status: 'pending' },
      { name: 'Kavita Iyer', flatId: 'A-201', direction: 'move_out', residentType: 'tenant', date: day(12), idProof: 'yes', agreement: 'yes', noc: 'yes', status: 'approved' },
    ]),
    events: ids('EVT', [
      { title: L('New Year celebration', 'नववर्ष समारोह', 'नववर्ष सोहळा'), category: 'festival', date: day(9), venue: L('Garden lawn', 'बगीचा', 'बाग'), budget: 45000, description: L('Music, dinner and games for all families.', 'सभी परिवारों के लिए संगीत, भोजन और खेल।', 'सर्व कुटुंबांसाठी संगीत, भोजन आणि खेळ.'), registrations: [] },
      { title: L('Health check-up camp', 'स्वास्थ्य जाँच शिविर', 'आरोग्य तपासणी शिबिर'), category: 'community', date: day(18), venue: L('Community hall', 'सामुदायिक भवन', 'सामुदायिक सभागृह'), budget: 8000, description: L('Free basic check-up for senior citizens.', 'वरिष्ठ नागरिकों के लिए निःशुल्क जाँच।', 'ज्येष्ठ नागरिकांसाठी मोफत तपासणी.'), registrations: [] },
    ]),
    chargers: [
      { id: 'EV-1', power: 7, rate: 14, status: 'available' },
      { id: 'EV-2', power: 7, rate: 14, status: 'in_use' },
      { id: 'EV-3', power: 22, rate: 18, status: 'available' },
      { id: 'EV-4', power: 22, rate: 18, status: 'maintenance' },
    ],
    charging: ids('CHG', [
      { chargerId: 'EV-1', flatId: 'A-101', date: day(-3), slot: 'evening', units: 18, amount: 252, status: 'completed' },
      { chargerId: 'EV-2', flatId: 'B-204', date: day(), slot: 'morning', units: 0, amount: 0, status: 'reserved' },
    ]),
    notifications: ids('NTF', [
      { to: 'resident', key: 'billReady', module: 'maintenance', date: day(-1), readBy: [] },
      { to: 'admin', key: 'newRegistration', module: 'residents', date: day(), readBy: [] },
      { to: 'staff', key: 'taskAssigned', module: 'complaints', date: day(-2), readBy: [] },
      { to: 'accountant', key: 'paymentSubmitted', module: 'maintenance', date: day(), readBy: [] },
    ]),
    activity: ids('ACT', [
      { actor: 'Suresh Kulkarni', role: 'admin', verb: 'updated', module: 'complaints', target: 'CMP-101', date: day(-2), time: '10:20' },
      { actor: 'Neha Joshi', role: 'accountant', verb: 'created', module: 'finance', target: 'INV-102', date: day(-3), time: '15:05' },
    ]),
  };
}

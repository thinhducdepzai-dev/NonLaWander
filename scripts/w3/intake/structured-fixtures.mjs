import {intakeTurn} from '../../../public/trip-intake.js';

const first=intakeTurn(null,'Ba người, 17/05/2028 đến 20/05/2028, 8h đến 20h',[]).state;
const money={amount:1250000,unit:'group'};
const pending={...first,pendingBudget:money};
const hours=(dayIndex,day,start,time)=>({intent:'day_start',dayIndex:String(dayIndex),
  evidence:Object.entries({day,start,time}).map(([role,quote])=>({role,quote}))});
const budget=(role,quote)=>({intent:'budget_scope',dayIndex:'none',evidence:[{role,quote}]});
// Constructed examples, not captured completions. Test use only.
const fixtures=[
  ['M01',hours(3,'Hôm ngay trước ngày về','rời khách sạn','10:35'),{...first,starts:[480,480,635,480]}],
  ['H01',hours(2,'hôm thứ nhì','ra khỏi','9h35'),{...first,starts:[480,575,480,480]}],
  ['E06',budget('trip','suốt chuyến'),{...first,budget:money}],
  ['M06',budget('day','một ngày'),{...first,pendingBudget:{...money,daily:true}}],
  ['H06',budget('trip','từ đầu đến cuối'),{...first,budget:money}],
];
export {first,pending,money,hours,budget,fixtures};

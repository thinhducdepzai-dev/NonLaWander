import ids from '../journeys/ids.json' with {type:'json'};

export async function seed(page,setup,mock) {
  return page.evaluate(async ({setup,mock,ids})=>{
    const {createTripStore} = await import('/trips.js');
    const {wallMinute,placeCategory} = await import('/calendar.js');
    const {loadLibrary} = await import('/data.js');
    const store = createTripStore(localStorage);
    const at = time=>wallMinute('2026-12-24',time);
    const make = ()=>{
      const {id} = store.create();
      store.setCalendarRange(id,at('08:00'),at('22:00'));
      store.setCalendarMode(id,'manual');
      store.setAgentMode(id,setup==='auto'?'auto':'ask');
      store.saveConversation(id,{messages:[],modelId:mock?'wander-mock':'local-demo'});
      return id;
    };
    const id = make(), other = make();
    const entries = setup==='empty' || setup==='busy' ? [] : setup==='long' ?
      [8,9,11,12,14,16,18,20].map(h=>[6,String(h).padStart(2,'0')+':00']) :
      [[6,'09:15'],[setup==='repeat'?6:11,'12:30'],[3,'18:15']];
    if (setup==='busy') store.changeCalendar(id,{type:'create',event:{id:'busy',title:'Hẹn',
      category:'other',fixed:true,start:at('08:00'),end:at('22:00')}});
    for (const [i,[index,time]] of entries.entries()) {
      const place = loadLibrary().find(p=>p.id===ids[index]);
      const event = {id:'v'+(i+1),placeId:place.id,title:place.name,category:placeCategory(place),
        fixed:setup==='fixed' && i===1,start:at(time),end:at(time)+place.duration};
      if (!store.changeCalendar(id,{type:'create',event}).trip) throw Error('Seed failed');
    }
    if (entries.length || setup==='busy') store.confirm(id);
    location.hash = '#trip/'+id;
    return [store.get(id),store.get(other)];
  },{setup,mock,ids});
}
